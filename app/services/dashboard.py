"""Impact dashboard (brief §7). Every number is a SQL aggregation.

Conventions
- The edition window is [starts_on 00:00, ends_on + 1 day 00:00) in Asia/Dubai.
  "After ends_on" means at or after the end of that window.
- Each section covers the current edition; figures outside the edition window are all time.
- Days and months are bucketed in Asia/Dubai.
"""

import uuid
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.errors import ApiError, not_found
from app.models import FestivalEdition
from app.services.common import dubai_day_after, dubai_day_start
from app.services.festivals import current_edition

TZ = "Asia/Dubai"


@dataclass
class Scope:
    edition: FestivalEdition
    ed_start: datetime
    ed_end: datetime  # exclusive: first instant after ends_on

    @property
    def params(self) -> dict[str, Any]:
        return {"ed": self.edition.id, "ed_start": self.ed_start, "ed_end": self.ed_end}


def resolve_scope(db: Session) -> Scope:
    """Every section covers the current festival edition."""
    ed = current_edition(db)
    if ed is None:
        raise ApiError(404, "NO_CURRENT_EDITION")
    return Scope(ed, dubai_day_start(ed.starts_on), dubai_day_after(ed.ends_on))


def _one(db: Session, sql: str, p: dict) -> Any:
    return db.execute(text(sql), p).scalar()


def _rows(db: Session, sql: str, p: dict) -> list[dict[str, Any]]:
    return [_clean(dict(r._mapping)) for r in db.execute(text(sql), p).all()]


def _clean(d: dict[str, Any]) -> dict[str, Any]:
    out = {}
    for k, v in d.items():
        if isinstance(v, Decimal):
            v = str(v.quantize(Decimal("0.01")))
        elif isinstance(v, uuid.UUID):
            v = str(v)
        elif isinstance(v, date | datetime):
            v = v.isoformat()
        out[k] = v
    return out


def _money(v: Any) -> str:
    return str(Decimal(v or 0).quantize(Decimal("0.01")))


def _ratio(num: int, den: int) -> str:
    return str((Decimal(num) / Decimal(den)).quantize(Decimal("0.0001"))) if den else "0.0000"


def _meta(s: Scope) -> dict[str, Any]:
    return {"edition_id": str(s.edition.id), "edition_name": f"{s.edition.name} {s.edition.year}",
            "starts_on": s.edition.starts_on.isoformat(), "ends_on": s.edition.ends_on.isoformat()}


CONFIRMED = "status IN ('confirmed','fulfilled') AND confirmed_at IS NOT NULL"


# ------------------------------------------------------------------ overview

def overview(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    earnings = dict(db.execute(text(
        "SELECT status, COALESCE(SUM(amount_aed),0) FROM earnings GROUP BY status"), p).all())
    return {
        **_meta(s),
        # What each figure covers: "edition" = this festival edition only; "all_time" = since the platform began;
        # "now" = a count of accounts as they stand today; "after_edition" = since the edition ended.
        "scopes": {"passport_holders": "all_time", "stamps": "edition", "active_businesses": "now",
                   "active_students": "now", "return_visits": "after_edition", "post_festival_orders": "after_edition",
                   "youth_earnings_owed_aed": "all_time", "youth_earnings_paid_aed": "all_time",
                   "volunteering_hours": "all_time"},
        "passport_holders": _one(db, "SELECT COUNT(*) FROM passport_holders", p),
        "stamps": _one(db, "SELECT COUNT(*) FROM stamps WHERE festival_edition_id = :ed", p),
        "active_businesses": _one(db, "SELECT COUNT(*) FROM users WHERE role='business' AND status='active'", p),
        "active_students": _one(db, "SELECT COUNT(*) FROM users WHERE role='student' AND status='active'", p),
        "return_visits": _one(db, "SELECT COUNT(*) FROM bookings WHERE status='checked_in' AND checked_in_at >= :ed_end "
                                  "", p),
        "post_festival_orders": _one(db, f"SELECT COUNT(*) FROM orders WHERE {CONFIRMED} AND confirmed_at >= :ed_end "
                                         "", p),
        "youth_earnings_owed_aed": _money(earnings.get("owed")),
        "youth_earnings_paid_aed": _money(earnings.get("paid")),
        "volunteering_hours": str(Decimal(_one(db, "SELECT COALESCE(SUM(hours),0) FROM volunteer_signups "
                                                    "WHERE status='attended' AND verified_at IS NOT NULL "
                                                    "", p))),
    }


# ------------------------------------------------------------------ festival

def festival(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    return {
        **_meta(s),
        "stamps_per_day": _rows(db, f"""
            SELECT (stamped_at AT TIME ZONE '{TZ}')::date AS day, COUNT(*) AS stamps
            FROM stamps WHERE festival_edition_id = :ed
            GROUP BY 1 ORDER BY 1""", p),
        "top_stalls": _rows(db, """
            SELECT st.id AS stall_id, st.stall_label, b.id AS business_id, b.name_en, b.name_ar, COUNT(*) AS stamps
            FROM stamps sp JOIN stalls st ON st.id = sp.stall_id JOIN business_profiles b ON b.id = st.business_id
            WHERE sp.source = 'stall' AND sp.festival_edition_id = :ed
            GROUP BY st.id, st.stall_label, b.id, b.name_en, b.name_ar
            ORDER BY stamps DESC, st.stall_label LIMIT 10""", p),
        "followers_gained": _rows(db, """
            SELECT b.id AS business_id, b.name_en, b.name_ar, COUNT(f.id) AS followers_gained
            FROM business_profiles b
            JOIN follows f ON f.business_id = b.id AND f.created_at >= :ed_start AND f.created_at < :ed_end
            GROUP BY b.id, b.name_en, b.name_ar ORDER BY followers_gained DESC, b.name_en""", p),
    }


# ------------------------------------------------------------------ returns

def returns(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    stamped = _one(db, "SELECT COUNT(DISTINCT passport_holder_id) FROM stamps WHERE festival_edition_id = :ed", p)
    returned = _one(db, """
        SELECT COUNT(DISTINCT sp.passport_holder_id) FROM stamps sp
        WHERE sp.festival_edition_id = :ed AND EXISTS (
            SELECT 1 FROM bookings bk WHERE bk.passport_holder_id = sp.passport_holder_id
            AND bk.status = 'checked_in' AND bk.checked_in_at >= :ed_end)""", p)
    return {
        **_meta(s),
        "checkins_by_month": _rows(db, f"""
            SELECT to_char(date_trunc('month', checked_in_at AT TIME ZONE '{TZ}'), 'YYYY-MM') AS month,
                   COUNT(*) AS checkins
            FROM bookings WHERE status = 'checked_in' AND checked_in_at >= :ed_end
            GROUP BY 1 ORDER BY 1""", p),
        "unique_returning_holders": _one(db, """
            SELECT COUNT(DISTINCT passport_holder_id) FROM bookings
            WHERE status = 'checked_in' AND checked_in_at >= :ed_end""", p),
        "holders_stamped_in_edition": stamped,
        "stamped_holders_who_returned": returned,
        # holders with >=1 stamp in the edition who later checked in to any event / holders with >=1 stamp
        "return_rate": _ratio(returned, stamped),
    }


# ------------------------------------------------------------------ orders

def orders(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    post = f"{CONFIRMED} AND confirmed_at >= :ed_end"
    total = _one(db, f"SELECT COUNT(*) FROM orders WHERE {post}", p)
    with_code = _one(db, f"SELECT COUNT(*) FROM orders WHERE {post} AND creator_code_id IS NOT NULL", p)
    # A repeat customer has 2+ confirmed orders at the same business, matched by the same
    # customer_phone or the same passport_holder_id. A holder group whose orders all share one
    # phone that is already a repeat group is not counted twice.
    repeat = _one(db, f"""
        WITH conf AS (SELECT * FROM orders WHERE {post}),
        rp AS (SELECT business_id, customer_phone FROM conf GROUP BY 1, 2 HAVING COUNT(*) >= 2),
        rh AS (SELECT business_id, passport_holder_id, MIN(customer_phone) AS phone,
                      COUNT(DISTINCT customer_phone) AS phones
               FROM conf WHERE passport_holder_id IS NOT NULL GROUP BY 1, 2 HAVING COUNT(*) >= 2)
        SELECT (SELECT COUNT(*) FROM rp) + (SELECT COUNT(*) FROM rh WHERE NOT (rh.phones = 1 AND EXISTS (
            SELECT 1 FROM rp WHERE rp.business_id = rh.business_id AND rp.customer_phone = rh.phone)))""", p)
    return {
        **_meta(s),
        "confirmed_by_month": _rows(db, f"""
            SELECT to_char(date_trunc('month', confirmed_at AT TIME ZONE '{TZ}'), 'YYYY-MM') AS month,
                   COUNT(*) AS orders, COALESCE(SUM(total_aed), 0) AS revenue_aed
            FROM orders WHERE {post} GROUP BY 1 ORDER BY 1""", p),
        "post_festival_confirmed_orders": total,
        "repeat_customers": repeat,
        "orders_with_creator_code": with_code,
        "creator_code_share": _ratio(with_code, total),
    }


# ------------------------------------------------------------------ youth

def youth(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    return {
        **_meta(s),
        "active_students_by_area_and_level": _rows(db, """
            SELECT COALESCE(sp.home_area, 'unknown') AS area, sp.education_level, COUNT(*) AS students
            FROM student_profiles sp JOIN users u ON u.id = sp.user_id
            WHERE u.status = 'active' GROUP BY 1, 2 ORDER BY 1, 2""", p),
        "gigs_completed": _one(db, "SELECT COUNT(*) FROM collaborations c JOIN gigs g ON g.id = c.gig_id "
                                   "WHERE g.status = 'completed' AND c.status = 'approved'", p),
        "earnings_by_type_and_status": _rows(db, """
            SELECT type, status, COUNT(*) AS count, COALESCE(SUM(amount_aed), 0) AS amount_aed
            FROM earnings GROUP BY 1, 2 ORDER BY 1, 2""", p),
        "top_creators_by_attributed_sales": _rows(db, """
            SELECT sp.id AS student_id, sp.full_name, COUNT(o.id) AS orders,
                   COALESCE(SUM(o.total_aed), 0) AS attributed_sales_aed
            FROM orders o JOIN creator_codes cc ON cc.id = o.creator_code_id
            JOIN student_profiles sp ON sp.id = cc.student_id
            WHERE o.status IN ('confirmed','fulfilled') AND o.confirmed_at IS NOT NULL
            GROUP BY sp.id, sp.full_name ORDER BY attributed_sales_aed DESC, orders DESC LIMIT 10""", p),
    }


# ------------------------------------------------------------------ heritage

def heritage(db: Session, s: Scope) -> dict[str, Any]:
    p = s.params
    return {
        **_meta(s),
        "story_sessions_completed": _one(db, "SELECT COUNT(*) FROM story_sessions WHERE status = 'completed' "
                                             "", p),
        "topics_covered": _rows(db, """
            SELECT topic, COUNT(*) AS sessions
            FROM story_sessions, unnest(heritage_topics) AS topic
            WHERE status = 'completed' GROUP BY topic ORDER BY sessions DESC, topic""", p),
        "volunteering_hours": str(Decimal(_one(db, "SELECT COALESCE(SUM(hours), 0) FROM volunteer_signups "
                                                   "WHERE status = 'attended' AND verified_at IS NOT NULL "
                                                   "", p))),
        "certificates_issued": _one(db, "SELECT COUNT(*) FROM certificates", p),
    }


# ------------------------------------------------------------------ loop

def loop(db: Session, s: Scope) -> dict[str, Any]:
    """Nested funnel: holders stamped in the edition -> of those, following any business ->
    of those, with a confirmed order (linked passport) or an event check-in since the edition began."""
    p = s.params
    row = db.execute(text("""
        WITH stamped AS (
            SELECT DISTINCT passport_holder_id AS h FROM stamps
            WHERE festival_edition_id = :ed),
        following AS (
            SELECT h FROM stamped WHERE EXISTS (SELECT 1 FROM follows f WHERE f.passport_holder_id = stamped.h)),
        converted AS (
            SELECT h FROM following WHERE
              EXISTS (SELECT 1 FROM orders o WHERE o.passport_holder_id = following.h
                      AND o.status IN ('confirmed','fulfilled') AND o.confirmed_at >= :ed_start)
              OR EXISTS (SELECT 1 FROM bookings b WHERE b.passport_holder_id = following.h
                      AND b.status = 'checked_in' AND b.checked_in_at >= :ed_start))
        SELECT (SELECT COUNT(*) FROM stamped), (SELECT COUNT(*) FROM following), (SELECT COUNT(*) FROM converted)
    """), p).one()
    stamped, following, converted = row
    return {
        **_meta(s),
        "funnel": [
            {"step": "stamped", "holders": stamped},
            {"step": "following_a_business", "holders": following},
            {"step": "ordered_or_checked_in", "holders": converted},
        ],
        "stamped_to_following_rate": _ratio(following, stamped),
        "following_to_converted_rate": _ratio(converted, following),
    }


# ------------------------------------------------------------------ stalls

def stalls(db: Session, s: Scope) -> list[dict[str, Any]]:
    """Active stalls of the edition, busiest first, including the ones with no stamps yet."""
    return _rows(db, """
        SELECT st.id AS stall_id, st.stall_label, b.id AS business_id, b.name_en, b.name_ar, b.category, b.area,
               b.logo_url, b.cover_url, COUNT(sp.id) AS stamps, RANK() OVER (ORDER BY COUNT(sp.id) DESC) AS rank
        FROM stalls st JOIN business_profiles b ON b.id = st.business_id
        LEFT JOIN stamps sp ON sp.stall_id = st.id AND sp.source = 'stall' AND sp.festival_edition_id = :ed
        WHERE st.festival_edition_id = :ed AND st.is_active
        GROUP BY st.id, b.id ORDER BY stamps DESC, st.stall_label""", s.params)


def stall(db: Session, s: Scope, stall_id: uuid.UUID) -> dict[str, Any]:
    everyone = stalls(db, s)
    me = next((r for r in everyone if r["stall_id"] == str(stall_id)), None)
    if me is None:
        raise not_found("stall")
    p = {**s.params, "stall": stall_id, "biz": me["business_id"]}
    total = sum(r["stamps"] for r in everyone)
    mine = "stall_id = :stall AND source = 'stall' AND festival_edition_id = :ed"
    return {
        **_meta(s), **me,
        "stalls": len(everyone),
        "share_of_stall_stamps": _ratio(me["stamps"], total),
        "average_stamps_per_stall": str((Decimal(total) / len(everyone)).quantize(Decimal("0.1"))),
        "stamps_per_day": _rows(db, f"""
            SELECT (stamped_at AT TIME ZONE '{TZ}')::date AS day, COUNT(*) AS stamps
            FROM stamps WHERE {mine} GROUP BY 1 ORDER BY 1""", p),
        "stamps_per_hour": _rows(db, f"""
            SELECT EXTRACT(HOUR FROM stamped_at AT TIME ZONE '{TZ}')::int AS hour, COUNT(*) AS stamps
            FROM stamps WHERE {mine} GROUP BY 1 ORDER BY 1""", p),
        "followers_gained": _one(db, "SELECT COUNT(*) FROM follows WHERE business_id = :biz "
                                     "AND created_at >= :ed_start AND created_at < :ed_end", p),
        "orders_in_edition": _one(db, f"SELECT COUNT(*) FROM orders WHERE business_id = :biz AND {CONFIRMED} "
                                      "AND confirmed_at >= :ed_start AND confirmed_at < :ed_end", p),
    }


SECTIONS = {
    "overview": overview, "festival": festival, "returns": returns, "orders": orders,
    "youth": youth, "heritage": heritage, "loop": loop,
}
