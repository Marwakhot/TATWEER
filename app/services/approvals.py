"""Organiser approval queues for businesses, students and events (brief §7)."""

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import ApiError, check_transition, not_found
from app.models import AuditLog, BusinessProfile, Event, Internship, StudentProfile, User
from app.services import consent as consent_svc
from app.services.audit import audit
from app.services.auth import set_user_status
from app.services.common import is_minor, now_utc
from app.services.notifications import notify_user

EVENT_TRANSITIONS: dict[str, set[str]] = {
    "draft": {"pending", "cancelled"},
    "pending": {"published", "draft", "cancelled"},  # draft = rejected by an organiser
    "published": {"cancelled", "completed", "pending"},  # pending = edited, needs re-approval
}


def pending_businesses(db: Session) -> list[tuple[BusinessProfile, User]]:
    return list(db.execute(
        select(BusinessProfile, User).join(User, User.id == BusinessProfile.user_id)
        .where(User.status == "pending").order_by(User.created_at)
    ).tuples().all())


def pending_students(db: Session) -> list[tuple[StudentProfile, User]]:
    return list(db.execute(
        select(StudentProfile, User).join(User, User.id == StudentProfile.user_id)
        .where(User.status == "pending").order_by(User.created_at)
    ).tuples().all())


def pending_events(db: Session) -> list[Event]:
    return list(db.scalars(select(Event).where(Event.status == "pending").order_by(Event.starts_at)).all())


def _require_note(decision: str, note: str | None) -> None:
    if decision == "reject" and not (note and note.strip()):
        raise ApiError(422, "NOTE_REQUIRED")


def decide_business(db: Session, organiser: User, user_id: uuid.UUID, decision: str, note: str | None) -> User:
    _require_note(decision, note)
    row = db.execute(
        select(BusinessProfile, User).join(User, User.id == BusinessProfile.user_id)
        .where(User.id == user_id).with_for_update(of=User)
    ).first()
    if row is None:
        raise not_found("business")
    profile, user = row
    if decision == "approve":
        missing = [f for f in ("lat", "lng") if getattr(profile, f) is None]
        if missing:
            raise ApiError(409, "APPROVAL_REQUIREMENTS_MISSING", missing=", ".join(missing))
        set_user_status(db, user, "active", organiser.id, note, "business.approved")
        profile.approved_by = organiser.id
        profile.approved_at = now_utc()
        notify_user(db, user.id, "account.approved")
    else:
        set_user_status(db, user, "rejected", organiser.id, note, "business.rejected")
        notify_user(db, user.id, "account.rejected", note=note)
    db.commit()
    return user


def decide_student(db: Session, organiser: User, user_id: uuid.UUID, decision: str, note: str | None) -> User:
    _require_note(decision, note)
    row = db.execute(
        select(StudentProfile, User).join(User, User.id == StudentProfile.user_id)
        .where(User.id == user_id).with_for_update(of=User)
    ).first()
    if row is None:
        raise not_found("student")
    profile, user = row
    if decision == "approve":
        # Rule 1: a minor can't be approved until guardian consent is approved.
        if is_minor(profile.date_of_birth) and not consent_svc.has_approved_consent(db, profile):
            raise ApiError(409, "CONSENT_REQUIRED")
        set_user_status(db, user, "active", organiser.id, note, "student.approved")
        profile.approved_by = organiser.id
        profile.approved_at = now_utc()
        notify_user(db, user.id, "account.approved")
    else:
        set_user_status(db, user, "rejected", organiser.id, note, "student.rejected")
        notify_user(db, user.id, "account.rejected", note=note)
    db.commit()
    return user


def set_event_status(db: Session, event: Event, target: str) -> str:
    previous = event.status
    check_transition(EVENT_TRANSITIONS, previous, target)
    event.status = target
    return previous


def decide_event(db: Session, organiser: User, event_id: uuid.UUID, decision: str, note: str | None) -> Event:
    """Only organisers publish events (approve -> published; reject -> back to draft with a note)."""
    _require_note(decision, note)
    event = db.scalars(select(Event).where(Event.id == event_id).with_for_update()).first()
    if event is None:
        raise not_found("event")
    host_user = db.scalar(select(BusinessProfile.user_id).where(BusinessProfile.id == event.host_business_id))
    if decision == "approve":
        if event.starts_at <= now_utc():
            raise ApiError(409, "EVENT_IN_PAST")
        previous = set_event_status(db, event, "published")
        event.approved_by = organiser.id
        event.rejection_note = None
        audit(db, organiser.id, "event.approved", "event", event.id, {"from": previous, "note": note})
        if host_user:
            notify_user(db, host_user, "event.approved", event_id=str(event.id))
    else:
        if event.status != "pending":
            raise ApiError(409, "INVALID_TRANSITION", current=event.status, target="draft")
        previous = set_event_status(db, event, "draft")
        event.rejection_note = note
        audit(db, organiser.id, "event.rejected", "event", event.id, {"from": previous, "note": note})
        if host_user:
            notify_user(db, host_user, "event.rejected", event_id=str(event.id), note=note)
    db.commit()
    return event


# ------------------------------------------------------------------ overview (the table under the decks)

# Where each item stands, in the organiser's words. Statuses left out were never sent for approval.
_USER_OUTCOME = {"pending": "pending", "active": "approved", "suspended": "approved", "rejected": "rejected"}
_EVENT_OUTCOME = {"pending": "pending", "published": "approved", "completed": "approved"}
_INTERNSHIP_OUTCOME = {"pending": "pending", "open": "approved", "closed": "approved", "rejected": "rejected"}
_DECISIONS = [f"{kind}.{verdict}" for kind in ("business", "student", "event", "internship")
              for verdict in ("approved", "rejected")]


def _event_outcome(e: Event) -> str | None:
    if e.status == "draft":  # a rejected event goes back to draft with the organiser's note
        return "rejected" if e.rejection_note else None
    if e.status == "cancelled":
        return "approved" if e.approved_by else None
    return _EVENT_OUTCOME.get(e.status)


def overview(db: Session) -> list[dict[str, Any]]:
    decided = dict(db.execute(select(AuditLog.target_id, func.max(AuditLog.at))
                              .where(AuditLog.action.in_(_DECISIONS)).group_by(AuditLog.target_id)).tuples().all())
    rows: list[dict[str, Any]] = []

    def add(kind: str, item_id: uuid.UUID, name: str | None, detail: str | None, area: str | None,
            status: str | None, submitted_at: Any, note: str | None, decided_at: Any = None) -> None:
        if status is None:
            return
        rows.append({"type": kind, "id": item_id, "name": name, "detail": detail, "area": area, "status": status,
                     "submitted_at": submitted_at,
                     "decided_at": None if status == "pending" else decided.get(item_id) or decided_at,
                     "note": note if status == "rejected" else None})

    for b, u in db.execute(select(BusinessProfile, User).join(User, User.id == BusinessProfile.user_id)).tuples():
        add("business", u.id, b.name_en or b.name_ar, b.category, b.area, _USER_OUTCOME.get(u.status),
            u.created_at, u.status_note, b.approved_at)
    for s, u in db.execute(select(StudentProfile, User).join(User, User.id == StudentProfile.user_id)).tuples():
        add("student", u.id, s.full_name, s.institution_name or s.education_level, s.home_area,
            _USER_OUTCOME.get(u.status), u.created_at, u.status_note, s.approved_at)
    for e, b in db.execute(select(Event, BusinessProfile)
                           .join(BusinessProfile, BusinessProfile.id == Event.host_business_id)).tuples():
        add("event", e.id, e.title_en or e.title_ar, b.name_en or b.name_ar, e.area, _event_outcome(e),
            e.created_at, e.rejection_note)
    for i, b in db.execute(select(Internship, BusinessProfile)
                           .join(BusinessProfile, BusinessProfile.id == Internship.business_id)).tuples():
        add("internship", i.id, i.title_en or i.title_ar, b.name_en or b.name_ar, i.area,
            _INTERNSHIP_OUTCOME.get(i.status), i.created_at, i.review_note)
    return sorted(rows, key=lambda r: r["decided_at"] or r["submitted_at"], reverse=True)
