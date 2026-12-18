"""Regressions for the December 2026 audit fixes (H-06..H-08, M-01, M-04..M-13, L-01..L-16)."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.errors import ApiError
from app.models import (
    Ambassador, AuditLog, Booking, Collaboration, Endorsement, Internship, InternshipLog, InternshipPlacement,
    StorySession, VolunteerSignup,
)
from app.services import collaborations, consent, events, gigs, internships, volunteering
from app.services.common import dubai_date, dubai_today, now_utc
from tests import factories as f

pytestmark = pytest.mark.anyio

B = "/api/v1/business"


def _internship(db, biz, **kw) -> Internship:
    t = dubai_today()
    defaults = dict(title_en="Harvest storyteller", track="documenting", area="liwa", starts_on=t - timedelta(days=7),
                    ends_on=t + timedelta(days=30), hours_per_week=10, seats=2, stipend_aed=Decimal("0"),
                    supervisor_name="Umm Khalid", funding_requested="committee", status="open")
    defaults.update(kw)
    i = Internship(business_id=biz.id, **defaults)
    db.add(i)
    db.commit()
    return i


def _actions(db, action: str) -> list[AuditLog]:
    return list(db.scalars(select(AuditLog).where(AuditLog.action == action)))


# ------------------------------------------------------------------ H-06

def test_revoking_consent_withdraws_internships_volunteering_and_sessions(db):
    org = f.organiser(db)
    _, biz = f.business(db)
    _, minor = f.student(db, age=16, consent="approved")
    placement = InternshipPlacement(internship_id=_internship(db, biz).id, student_id=minor.id, status="applied")
    ev = f.event(db, biz)
    signup = VolunteerSignup(event_id=ev.id, student_id=minor.id, status="approved")
    g = f.gig(db, biz)
    collab = Collaboration(gig_id=g.id, business_id=biz.id, student_id=minor.id, status="story_session")
    db.add_all([placement, signup, collab])
    db.flush()
    session = StorySession(collaboration_id=collab.id, scheduled_at=now_utc() + timedelta(days=2),
                           location_text="Liwa souq", is_public_location=True, supervisor_name="Aunt")
    db.add(session)
    db.commit()

    consent.revoke(db, org, minor, "Guardian called the committee")
    db.expire_all()
    assert db.get(InternshipPlacement, placement.id).status == "withdrawn"
    assert db.get(VolunteerSignup, signup.id).status == "rejected"
    assert db.get(StorySession, session.id).status == "cancelled"
    assert _actions(db, "placements.withdrawn_consent_revoked")
    assert _actions(db, "volunteering.withdrawn_consent_revoked")


# ------------------------------------------------------------------ H-07

def test_volunteer_signup_respects_event_min_age(db):
    _, biz = f.business(db)
    su, teen = f.student(db, age=15, consent="approved")
    ev = f.event(db, biz, min_age=18)
    with pytest.raises(ApiError) as e:
        volunteering.sign_up(db, su, teen, ev.id, None)
    assert e.value.code == "TOO_YOUNG"
    ok = f.event(db, biz, min_age=14)
    assert volunteering.sign_up(db, su, teen, ok.id, None).status == "applied"


# ------------------------------------------------------------------ H-08

async def test_suspended_ambassador_leaves_public_listing_and_endorsements(client, db):
    org = f.organiser(db)
    amb_user, amb = f.student(db, full_name="Hamdan Al Mazrouei")
    _, other = f.student(db, full_name="Mira")
    a = Ambassador(student_id=amb.id, area="liwa", appointed_by=org.id, appointed_at=now_utc())
    db.add(a)
    db.flush()
    db.add(Endorsement(ambassador_id=a.id, student_id=other.id, note="Reliable and kind"))
    db.commit()
    youth = (await client.get("/api/v1/public/youth")).json()
    assert [x["first_name"] for x in youth["ambassadors"]] == ["Hamdan"]
    assert internships.endorsements_for(db, [other.id])

    amb_user.status = "suspended"
    db.commit()
    youth = (await client.get("/api/v1/public/youth")).json()
    assert youth["ambassadors"] == []
    assert internships.endorsements_for(db, [other.id]) == {}


# ------------------------------------------------------------------ M-01, L-02

async def test_internship_patch_null_required_field_is_422(client, db):
    bu, biz = f.business(db)
    i = _internship(db, biz, status="draft")
    for field in ("starts_on", "hours_per_week", "track"):
        r = await client.patch(f"{B}/internships/{i.id}", headers=f.headers(bu), json={field: None})
        assert r.status_code == 422, (field, r.text)
        assert r.json()["error"]["code"] == "VALIDATION_ERROR"
    r = await client.patch(f"{B}/internships/{i.id}", headers=f.headers(bu), json={"min_age": None})
    assert r.status_code == 200  # optional fields may still be cleared


# ------------------------------------------------------------------ M-04

def test_cancelling_event_cancels_tickets_and_volunteer_places(db):
    bu, biz = f.business(db)
    _, s = f.student(db)
    ev = f.event(db, biz)
    bk = f.booking(db, ev, f.holder(db))
    signup = VolunteerSignup(event_id=ev.id, student_id=s.id, status="approved")
    db.add(signup)
    db.commit()
    events.change_status(db, bu, biz, ev.id, "cancelled")
    db.expire_all()
    assert db.get(Booking, bk.id).status == "cancelled"
    assert db.get(VolunteerSignup, signup.id).status == "rejected"


# ------------------------------------------------------------------ M-05, M-06, L-11

def test_capacity_cannot_drop_below_booked_seats(db):
    bu, biz = f.business(db)
    ev = f.event(db, biz)
    f.booking(db, ev, f.holder(db))  # party of 2
    f.booking(db, ev, f.holder(db, "Other"), code="TK-0002")
    with pytest.raises(ApiError) as e:
        events.update_event(db, bu, biz, ev.id, {"capacity": 3})
    assert e.value.code == "CAPACITY_BELOW_BOOKED"
    assert events.update_event(db, bu, biz, ev.id, {"capacity": 4}).capacity == 4


def test_wording_fix_keeps_event_live_but_other_edits_need_reapproval(db):
    bu, biz = f.business(db)
    ev = f.event(db, biz)
    assert events.update_event(db, bu, biz, ev.id, {"title_en": "Date harvest day!"}).status == "published"
    assert _actions(db, "event.edited_live")
    later = ev.starts_at + timedelta(days=1)
    e = events.update_event(db, bu, biz, ev.id, {"starts_at": later, "ends_at": later + timedelta(hours=3)})
    assert e.status == "pending"


def test_past_event_cannot_be_submitted(db):
    bu, biz = f.business(db)
    ev = f.event(db, biz, status="draft", starts_in_days=-1)
    with pytest.raises(ApiError) as e:
        events.submit_event(db, bu, biz, ev.id)
    assert e.value.code == "EVENT_IN_PAST"


# ------------------------------------------------------------------ M-07

def test_session_of_cancelled_gig_cannot_complete(db):
    bu, biz = f.business(db)
    su, s = f.student(db)
    g = f.gig(db, biz)
    collab = Collaboration(gig_id=g.id, business_id=biz.id, student_id=s.id, status="story_session")
    db.add(collab)
    db.flush()
    session = StorySession(collaboration_id=collab.id, scheduled_at=now_utc() + timedelta(days=1),
                           location_text="Farm shop", is_public_location=True)
    db.add(session)
    db.commit()
    gigs.cancel_gig(db, bu, biz, g.id)
    db.expire_all()
    assert db.get(StorySession, session.id).status == "cancelled"
    # Even a session left scheduled on a cancelled collaboration can't be completed.
    s2 = StorySession(collaboration_id=collab.id, scheduled_at=now_utc() + timedelta(days=1),
                      location_text="Farm shop", is_public_location=True)
    db.add(s2)
    db.commit()
    with pytest.raises(ApiError):
        collaborations.student_session_update(db, su, s, s2.id, "We talked about dates", None, ["dates"])


# ------------------------------------------------------------------ M-08, M-09

async def test_one_reporter_cannot_flag_and_pending_cannot_report(client, db):
    org = f.organiser(db)
    target, _ = f.business(db)
    reporter, _ = f.student(db)
    body = {"target_type": "user", "target_id": str(target.id), "reason": "spam"}
    for _ in range(3):
        assert (await client.post("/api/v1/reports", headers=f.headers(reporter), json=body)).status_code == 201
    rows = (await client.get("/api/v1/organiser/reports", headers=f.headers(org))).json()["items"]
    assert rows and not any(r["flagged"] for r in rows)
    for _ in range(2):
        other, _ = f.student(db)
        await client.post("/api/v1/reports", headers=f.headers(other), json=body)
    rows = (await client.get("/api/v1/organiser/reports", headers=f.headers(org))).json()["items"]
    assert all(r["flagged"] for r in rows)

    pending, _ = f.student(db, status="pending")
    r = await client.post("/api/v1/reports", headers=f.headers(pending), json=body)
    assert r.status_code == 403 and r.json()["error"]["code"] == "ACCOUNT_NOT_ACTIVE"


# ------------------------------------------------------------------ M-10, M-11

def _active_placement(db):
    bu, biz = f.business(db)
    _, s = f.student(db)
    p = InternshipPlacement(internship_id=_internship(db, biz).id, student_id=s.id, status="active",
                            accepted_at=now_utc())
    db.add(p)
    db.commit()
    return bu, biz, s, p


def test_reviewed_hours_cannot_be_redecided_and_reviews_are_audited(db):
    bu, biz, s, p = _active_placement(db)
    lg = internships.log_hours(db, s, p.id, dubai_today(), Decimal("4"), "Filmed the harvest")
    internships.review_log(db, bu, biz, lg.id, "verify")
    assert _actions(db, "internship_log.verified")
    with pytest.raises(ApiError) as e:
        internships.review_log(db, bu, biz, lg.id, "reject")
    assert e.value.code == "INVALID_TRANSITION"


def test_daily_hours_are_capped_at_twelve(db):
    _, _, s, p = _active_placement(db)
    day = dubai_today()
    internships.log_hours(db, s, p.id, day, Decimal("8"), "Morning shift")
    internships.log_hours(db, s, p.id, day, Decimal("4"), "Evening shift")
    with pytest.raises(ApiError) as e:
        internships.log_hours(db, s, p.id, day, Decimal("1"), "One more hour")
    assert e.value.code == "DAILY_HOURS_EXCEEDED"
    assert db.query(InternshipLog).count() == 2


# ------------------------------------------------------------------ L-01

def test_dates_use_the_uae_calendar_day():
    late_evening_utc = datetime(2026, 1, 10, 21, 0, tzinfo=UTC)  # 01:00 on 11 Jan in Dubai
    assert str(dubai_date(late_evening_utc)) == "2026-01-11"


# ------------------------------------------------------------------ L-14

def test_order_keeps_commission_rate_from_when_it_was_placed(db):
    from app.services import attribution

    bu, biz = f.business(db)
    _, s = f.student(db)
    code = attribution.get_or_create_code(db, s, biz, None, Decimal("10"))
    db.commit()
    prod = f.product(db, biz, price="100.00")
    order, _ = attribution.create_order(db, biz.id, "Customer", "+971501234567", [{"product_id": prod.id, "qty": 1}],
                                        "whatsapp", code.code, None)
    attribution.get_or_create_code(db, s, biz, None, Decimal("25"))  # a later gig at a higher rate
    db.commit()
    attribution.change_order_status(db, bu, biz, order.id, "confirmed")
    from app.models import Earning
    earning = db.scalar(select(Earning).where(Earning.order_id == order.id))
    assert earning.amount_aed == Decimal("10.00")


# ------------------------------------------------------------------ L-03, L-16, M-12

async def test_unknown_page_is_html_but_unknown_api_route_is_json(client):
    page = await client.get("/no-such-page", headers={"Accept": "text/html"})
    assert page.status_code == 404 and "Page not found" in page.text
    api = await client.get("/api/v1/no-such-route", headers={"Accept": "text/html"})
    assert api.status_code == 404 and api.json()["error"]["code"] == "NOT_FOUND"


async def test_csp_allows_google_fonts_only(client):
    csp = (await client.get("/index.html")).headers["content-security-policy"]
    assert "style-src 'self' https://fonts.googleapis.com;" in csp
    assert "font-src 'self' https://fonts.gstatic.com;" in csp
    assert "script-src 'self';" in csp
