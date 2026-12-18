"""Year-round events (listed by businesses, published by organisers) and ticket check-in."""

import uuid
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.errors import ApiError, not_found
from app.models import (
    Booking, BusinessProfile, Event, PassportHolder, Stamp, StampTier, StudentProfile, User, VolunteerSignup,
)
from app.services.approvals import set_event_status
from app.services.audit import audit
from app.services.common import now_utc
from app.services.notifications import notify_user

EDITABLE = ("draft", "pending", "published")
# Wording-only fields: fixing a typo in these keeps a published event live (the edit is audited).
# Any other change (time, place, price, capacity, audience) sends it back to the organisers.
TEXT_FIELDS = frozenset({"title_en", "title_ar", "description_en", "description_ar",
                         "accessibility_notes_en", "accessibility_notes_ar"})


def own_event(db: Session, business: BusinessProfile, event_id: uuid.UUID, lock: bool = False) -> Event:
    stmt = select(Event).where(Event.id == event_id, Event.host_business_id == business.id)
    e = db.scalars(stmt.with_for_update() if lock else stmt).first()
    if e is None:
        raise not_found("event")
    return e


def _validate(db: Session, e: Event) -> None:
    if e.ends_at <= e.starts_at:
        raise ApiError(422, "EVENT_DATES_INVALID")
    span_minutes = (e.ends_at - e.starts_at).total_seconds() / 60
    if e.duration_minutes > span_minutes:
        raise ApiError(422, "VALIDATION_ERROR")
    if e.min_tier_id and db.get(StampTier, e.min_tier_id) is None:
        raise not_found("stamp_tier")
    if not (e.title_en or e.title_ar):
        raise ApiError(422, "VALIDATION_ERROR")


def create_event(db: Session, actor: User, business: BusinessProfile, data: dict[str, Any]) -> Event:
    e = Event(host_business_id=business.id, status="draft", **data)
    _validate(db, e)
    db.add(e)
    db.flush()
    audit(db, actor.id, "event.created", "event", e.id)
    db.commit()
    return e


def update_event(db: Session, actor: User, business: BusinessProfile, event_id: uuid.UUID,
                 data: dict[str, Any]) -> Event:
    """Draft/pending events can be edited freely. Editing a published event sends it back to
    `pending` for organiser re-approval (it leaves the public listing until approved)."""
    e = own_event(db, business, event_id, lock=True)
    if e.status not in EDITABLE:
        raise ApiError(409, "NOT_ALLOWED_IN_STATE", status=e.status)
    if "capacity" in data and data["capacity"] is not None:
        booked = db.scalar(select(func.coalesce(func.sum(Booking.party_size), 0)).where(
            Booking.event_id == e.id, Booking.status.in_(("booked", "checked_in")))) or 0
        if data["capacity"] < booked:
            raise ApiError(409, "CAPACITY_BELOW_BOOKED", booked=booked)
    for k, v in data.items():
        setattr(e, k, v)
    _validate(db, e)
    if e.status == "published":
        if set(data) <= TEXT_FIELDS:
            audit(db, actor.id, "event.edited_live", "event", e.id, {"fields": sorted(data)})
        else:
            set_event_status(db, e, "pending")
            e.approved_by = None
            audit(db, actor.id, "event.edited_needs_reapproval", "event", e.id, {"fields": sorted(data)})
    db.commit()
    return e


def submit_event(db: Session, actor: User, business: BusinessProfile, event_id: uuid.UUID) -> Event:
    e = own_event(db, business, event_id, lock=True)
    _validate(db, e)
    if e.starts_at <= now_utc():
        raise ApiError(409, "EVENT_IN_PAST")
    set_event_status(db, e, "pending")
    audit(db, actor.id, "event.submitted", "event", e.id)
    db.commit()
    return e


def change_status(db: Session, actor: User, business: BusinessProfile, event_id: uuid.UUID, target: str) -> Event:
    """Business may cancel (draft/pending/published) or mark a published event completed.
    Publishing is organiser-only and not reachable from here."""
    if target not in ("cancelled", "completed"):
        raise ApiError(422, "VALIDATION_ERROR")
    e = own_event(db, business, event_id, lock=True)
    if target == "completed" and e.starts_at > now_utc():
        raise ApiError(409, "EVENT_NOT_STARTED")
    previous = set_event_status(db, e, target)
    audit(db, actor.id, f"event.{target}", "event", e.id, {"from": previous})
    if target == "cancelled":
        cancel_dependents(db, actor, e)
    db.commit()
    return e


def cancel_dependents(db: Session, actor: User, e: Event) -> None:
    """A cancelled event takes its open tickets and volunteer places with it (each audited);
    volunteers are told. Tickets show as cancelled in the visitor's passport."""
    tickets = db.execute(
        update(Booking).where(Booking.event_id == e.id, Booking.status == "booked")
        .values(status="cancelled").returning(Booking.id)
    ).scalars().all()
    if tickets:
        audit(db, actor.id, "bookings.cancelled_event_cancelled", "event", e.id, {"booking_ids": list(tickets)})
    signups = db.execute(
        update(VolunteerSignup).where(VolunteerSignup.event_id == e.id,
                                      VolunteerSignup.status.in_(("applied", "approved")))
        .values(status="rejected").returning(VolunteerSignup.student_id)
    ).scalars().all()
    if signups:
        audit(db, actor.id, "volunteering.cancelled_event_cancelled", "event", e.id,
              {"student_ids": list(signups)})
        for uid in db.scalars(select(StudentProfile.user_id).where(StudentProfile.id.in_(signups))):
            notify_user(db, uid, "event.cancelled", event_id=str(e.id), event_title=e.title_en or e.title_ar)


def delete_event(db: Session, business: BusinessProfile, event_id: uuid.UUID) -> None:
    e = own_event(db, business, event_id, lock=True)
    if e.status != "draft":
        raise ApiError(409, "NOT_ALLOWED_IN_STATE", status=e.status)
    db.delete(e)
    db.commit()


def attendees(db: Session, business: BusinessProfile, event_id: uuid.UUID) -> list[dict]:
    e = own_event(db, business, event_id)
    rows = db.execute(
        select(Booking, PassportHolder.display_name)
        .join(PassportHolder, PassportHolder.id == Booking.passport_holder_id)
        .where(Booking.event_id == e.id).order_by(Booking.created_at)
    ).all()
    return [{"booking_id": b.id, "ticket_code": b.ticket_code, "holder_display_name": name,
             "party_size": b.party_size, "status": b.status, "total_aed": b.total_aed,
             "discount_percent_applied": b.discount_percent_applied, "checked_in_at": b.checked_in_at}
            for b, name in rows]


def check_in(db: Session, actor: User, business: BusinessProfile, event_id: uuid.UUID, ticket_code: str) -> dict:
    """Idempotent: checking in an already checked-in ticket returns it unchanged."""
    e = own_event(db, business, event_id)
    if e.status not in ("published", "completed"):
        raise ApiError(409, "NOT_ALLOWED_IN_STATE", status=e.status)
    b = db.scalars(
        select(Booking).where(Booking.event_id == e.id, Booking.ticket_code == ticket_code.strip().upper())
        .with_for_update()
    ).first()
    if b is None:
        raise ApiError(404, "TICKET_NOT_FOUND")
    if b.status == "checked_in":
        return {"booking_id": b.id, "status": b.status, "checked_in_at": b.checked_in_at, "already_checked_in": True,
                "party_size": b.party_size}
    if b.status != "booked":
        raise ApiError(409, "TICKET_NOT_CHECKABLE", status=b.status)
    b.status = "checked_in"
    b.checked_in_at = now_utc()
    if e.gives_stamp:
        db.execute(
            insert(Stamp).values(id=uuid.uuid4(), passport_holder_id=b.passport_holder_id, business_id=e.host_business_id,
                                 source="event", event_id=e.id, stamped_at=b.checked_in_at)
            .on_conflict_do_nothing(index_elements=["passport_holder_id", "event_id"],
                                    index_where=Stamp.source == "event")
        )
        # Stamp means follow (concept §05).
        from app.services.visitors import _follow

        _follow(db, db.get(PassportHolder, b.passport_holder_id), e.host_business_id, "stamp")
    audit(db, actor.id, "booking.checked_in", "booking", b.id, {"event_id": e.id})
    db.commit()
    return {"booking_id": b.id, "status": b.status, "checked_in_at": b.checked_in_at, "already_checked_in": False,
            "party_size": b.party_size}
