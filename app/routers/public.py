"""Public endpoints (no login) and the /r/{code} attribution redirect."""

import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import ratelimit
from app.auth.hashing import hash_password, verify_password
from app.config import get_settings
from app.db import get_db
from app.errors import ApiError
from app.models import BusinessProfile, ContentPost, Event, PassportHolder, StudentProfile, User
from app.models.enums import AREAS, BUSINESS_CATEGORIES, EVENT_TYPES, HERITAGE_TOPICS, INTERESTS
from app.routers.common import PageParams
from app.schemas.business import ProductOut
from app.schemas.common import In, Page, Phone
from app.schemas.views import BusinessPublic, EventPublic
from app.schemas.creator import ConsentDecisionIn, ConsentView, VerifyOut
from app.services import attribution
from app.services import certificates as cert_svc
from app.services import consent as consent_svc
from app.services import ambassadors as ambassadors_svc
from app.services import bookings as bookings_svc
from app.services import qr
from app.services import stories as stories_svc
from app.services import visitors
from app.services import business as biz_svc
from app.services.common import dubai_day_after, dubai_day_start, escape_like, now_utc, paginate
from app.services.notifications import first_name

router = APIRouter(prefix="/api/v1/public", tags=["public"])
top_level = APIRouter(include_in_schema=False)


def _active_businesses():
    return select(BusinessProfile).join(User, User.id == BusinessProfile.user_id).where(User.status == "active")


@router.get("/businesses", response_model=Page[BusinessPublic])
def list_businesses(category: Literal[BUSINESS_CATEGORIES] | None = None,  # type: ignore[valid-type]
                    area: Literal[AREAS] | None = None,  # type: ignore[valid-type]
                    q: str | None = Query(default=None, max_length=100), pg: PageParams = Depends(),
                    db: Session = Depends(get_db)):
    stmt = _active_businesses()
    if category:
        stmt = stmt.where(BusinessProfile.category == category)
    if area:
        stmt = stmt.where(BusinessProfile.area == area)
    if q:
        like = f"%{escape_like(q.strip())}%"
        stmt = stmt.where(or_(BusinessProfile.name_en.ilike(like, escape="\\"),
                              BusinessProfile.name_ar.ilike(like, escape="\\"),
                              BusinessProfile.story_en.ilike(like, escape="\\")))
    return paginate(db, stmt.order_by(BusinessProfile.name_en), pg.page, pg.page_size)


class PublicPost(BaseModel):
    id: uuid.UUID
    platform: str
    url: str
    caption_en: str | None
    caption_ar: str | None
    posted_at: datetime
    creator_first_name: str


class StorefrontOut(BaseModel):
    business: BusinessPublic
    products: list[ProductOut]
    content_posts: list[PublicPost]
    stories: list[dict]


@router.get("/businesses/{business_id}", response_model=StorefrontOut)
def storefront(business_id: uuid.UUID, db: Session = Depends(get_db)):
    """Profile, available products and recent content posts (creators shown by first name only)."""
    b = attribution.active_business_or_404(db, business_id)
    posts = db.execute(
        select(ContentPost, StudentProfile.full_name).join(StudentProfile, StudentProfile.id == ContentPost.student_id)
        .where(ContentPost.business_id == b.id).order_by(ContentPost.posted_at.desc()).limit(12)
    ).all()
    return StorefrontOut(
        business=BusinessPublic.model_validate(b),
        products=[ProductOut.model_validate(p) for p in biz_svc.list_products(db, b, available_only=True)],
        content_posts=[PublicPost(id=p.id, platform=p.platform, url=p.url, caption_en=p.caption_en,
                                  caption_ar=p.caption_ar, posted_at=p.posted_at, creator_first_name=first_name(n))
                       for p, n in posts],
        stories=stories_svc.list_public(db, business_id=b.id, page_size=6)["items"],
    )


@router.get("/events", response_model=Page[EventPublic])
def list_events(from_: date | None = Query(default=None, alias="from"), to: date | None = None,
                type: Literal[EVENT_TYPES] | None = None,  # type: ignore[valid-type]
                area: Literal[AREAS] | None = None,  # type: ignore[valid-type]
                pg: PageParams = Depends(), db: Session = Depends(get_db)):
    """Published events only. Without ?from= only events that haven't ended are listed."""
    stmt = (select(Event, BusinessProfile.name_en, BusinessProfile.name_ar)
            .join(BusinessProfile, BusinessProfile.id == Event.host_business_id)
            .join(User, User.id == BusinessProfile.user_id)
            .where(Event.status == "published", User.status == "active"))
    stmt = stmt.where(Event.ends_at >= (dubai_day_start(from_) if from_ else now_utc()))
    if to:
        stmt = stmt.where(Event.starts_at < dubai_day_after(to))
    if type:
        stmt = stmt.where(Event.type == type)
    if area:
        stmt = stmt.where(Event.area == area)

    def row(r):
        e, name_en, name_ar = r
        return EventPublic.model_validate(e).model_copy(update={"host_name_en": name_en, "host_name_ar": name_ar})

    return paginate(db, stmt.order_by(Event.starts_at), pg.page, pg.page_size, transform=row, scalars=False)


class OrderLine(In):
    product_id: uuid.UUID
    qty: int = Field(ge=1, le=100)


class PublicOrderIn(In):
    customer_name: str = Field(min_length=2, max_length=100)
    customer_phone: Phone
    items: list[OrderLine] = Field(min_length=1, max_length=50)
    channel: Literal["whatsapp", "pickup", "in_person"] = "whatsapp"
    creator_code: str | None = Field(default=None, max_length=40)


class PublicOrderOut(BaseModel):
    reference: str
    total_aed: Decimal
    whatsapp_url: str | None


@router.post("/businesses/{business_id}/orders", response_model=PublicOrderOut, status_code=201,
             dependencies=[Depends(ratelimit.limit("public_order", 10, 600))])
def place_order(business_id: uuid.UUID, data: PublicOrderIn, request: Request, db: Session = Depends(get_db)):
    """Creator code: from the body, else the liwa_ref cookie; ignored unless it belongs to this business."""
    if not data.customer_phone:
        from app.errors import ApiError
        raise ApiError(422, "INVALID_PHONE")
    order, wa = attribution.create_order(
        db, business_id, data.customer_name, data.customer_phone,
        [line.model_dump() for line in data.items], data.channel, data.creator_code,
        request.cookies.get(attribution.REF_COOKIE),
        # A visitor with a Liwa Passport sees this order under the shop's stamp. Never creates a passport.
        passport_holder_id=getattr(_holder(request, db), "id", None),
    )
    return PublicOrderOut(reference=order.reference, total_aed=order.total_aed, whatsapp_url=wa)


# ------------------------------------------------------------------ stories of Al Dhafra

@router.get("/stories")
def list_stories(topic: Literal[HERITAGE_TOPICS] | None = None,  # type: ignore[valid-type]
                 area: Literal[AREAS] | None = None,  # type: ignore[valid-type]
                 business_id: uuid.UUID | None = None, q: str | None = Query(default=None, max_length=100),
                 pg: PageParams = Depends(), db: Session = Depends(get_db)):
    """Heritage notes from completed story sessions that the student shared and the business hasn't hidden.
    Creators by first name only; contact details removed."""
    out = stories_svc.list_public(db, topic=topic, area=area, business_id=business_id, q=q,
                                  page=pg.page, page_size=pg.page_size)
    out["topics"] = stories_svc.topic_counts(db)
    return out


# ------------------------------------------------------------------ year-round calendar and booking (visitors)

class BookingIn(In):
    party_size: int = Field(default=1, ge=1, le=bookings_svc.MAX_PARTY)
    name: str | None = Field(default=None, min_length=2, max_length=100)


def _holder(request: Request, db: Session):
    return visitors.holder_from_cookie(db, request.cookies.get(visitors.PASSPORT_COOKIE))


@router.get("/calendar")
def calendar(request: Request, from_: date | None = Query(default=None, alias="from"), to: date | None = None,
             type: Literal[EVENT_TYPES] | None = None,  # type: ignore[valid-type]
             area: Literal[AREAS] | None = None,  # type: ignore[valid-type]
             interest: Literal[INTERESTS] | None = None,  # type: ignore[valid-type]
             family: bool = False, business_id: uuid.UUID | None = None, pg: PageParams = Depends(),
             db: Session = Depends(get_db)):
    """Upcoming events at this visitor's price (their stamp level's discount), seats left, levels needed,
    and their own ticket. `passport` gives their stamps and level."""
    return bookings_svc.calendar(db, _holder(request, db), from_=from_, to=to, type_=type, area=area,
                                 interest=interest, family=family, page=pg.page, page_size=pg.page_size,
                                 business_id=business_id)


@router.get("/calendar/{event_id}")
def calendar_event(event_id: uuid.UUID, request: Request, db: Session = Depends(get_db)):
    return bookings_svc.event_detail(db, _holder(request, db), event_id)


@router.post("/events/{event_id}/bookings", status_code=201,
             dependencies=[Depends(ratelimit.limit("public_booking", 10, 600))])
def book_event(event_id: uuid.UUID, data: BookingIn, request: Request, response: Response,
               db: Session = Depends(get_db)):
    """Book with this visitor's discount and get a ticket code. The host checks it on arrival, which adds a stamp.
    `name` is what the host sees on their attendee list."""
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    bk = bookings_svc.book(db, holder, event_id, data.party_size, data.name)
    if new_cookie:
        _set_passport_cookie(response, holder)
    return {"id": bk.id, "ticket_code": bk.ticket_code, "party_size": bk.party_size, "status": bk.status,
            "unit_price_aed": bk.unit_price_aed, "discount_percent_applied": bk.discount_percent_applied,
            "total_aed": bk.total_aed}


@router.get("/passport/bookings")
def my_bookings(request: Request, db: Session = Depends(get_db)):
    """This browser's tickets, upcoming and past."""
    return bookings_svc.my_bookings(db, _holder(request, db))


@router.post("/passport/bookings/{booking_id}/cancel",
             dependencies=[Depends(ratelimit.limit("public_booking", 10, 600))])
def cancel_booking(booking_id: uuid.UUID, request: Request, db: Session = Depends(get_db)):
    bk = bookings_svc.cancel(db, _holder(request, db), booking_id)
    return {"id": bk.id, "status": bk.status}


# ------------------------------------------------------------------ youth of Al Dhafra

@router.get("/youth")
def youth(db: Session = Depends(get_db)):
    """Youth Ambassadors (first name only) and open internships."""
    return ambassadors_svc.public_youth(db)


# ------------------------------------------------------------------ meet the producers (visitors, no login)

def _set_passport_cookie(resp: Response, holder) -> None:
    resp.set_cookie(visitors.PASSPORT_COOKIE, visitors.cookie_value(holder),
                    max_age=visitors.PASSPORT_COOKIE_DAYS * 86400, path="/", httponly=True, samesite="lax",
                    secure=get_settings().cookies_secure)


class PassportSignupIn(In):
    display_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    home_country: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")


class PassportLoginIn(In):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


@router.post("/passport/register", status_code=201, dependencies=[Depends(ratelimit.limit("passport_register", 10, 3600))])
def passport_register(data: PassportSignupIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """A visitor's account in the Liwa Passport app. The passport this browser already has (stamps included) becomes
    the account, unless it already belongs to another account; then a new passport is made."""
    email = data.email.lower()
    if db.scalar(select(PassportHolder.id).where(PassportHolder.email == email)) is not None:
        raise ApiError(409, "EMAIL_TAKEN")
    holder = visitors.holder_from_cookie(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    if holder is None or holder.email is not None or holder.display_name == "Demo visitor":
        holder = PassportHolder(display_name=data.display_name)
        db.add(holder)
    holder.display_name, holder.email = data.display_name.strip(), email
    holder.password_hash = hash_password(data.password)
    if data.home_country:
        holder.home_country = data.home_country
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "EMAIL_TAKEN") from None
    _set_passport_cookie(response, holder)
    return visitors.passport(db, holder)


@router.post("/passport/login", dependencies=[Depends(ratelimit.limit("passport_login", 20, 300))])
def passport_login(data: PassportLoginIn, response: Response, db: Session = Depends(get_db)):
    holder = db.scalar(select(PassportHolder).where(PassportHolder.email == data.email.lower()))
    if not verify_password(holder.password_hash if holder else None, data.password) or holder is None:
        raise ApiError(401, "INVALID_CREDENTIALS")
    _set_passport_cookie(response, holder)
    return visitors.passport(db, holder)


@router.post("/passport/logout", status_code=204)
def passport_logout():
    """Forgets this browser's passport (the account keeps it; logging in brings it back)."""
    out = Response(status_code=204)
    out.delete_cookie(visitors.PASSPORT_COOKIE, path="/", httponly=True, samesite="lax", secure=get_settings().cookies_secure)
    return out


@router.get("/producers")
def producers(request: Request, q: str | None = Query(default=None, max_length=100),
              category: Literal[BUSINESS_CATEGORIES] | None = None,  # type: ignore[valid-type]
              area: Literal[AREAS] | None = None,  # type: ignore[valid-type]
              visitors_welcome: bool = False, pg: PageParams = Depends(), db: Session = Depends(get_db)):
    """Producer cards for the directory. q also matches what they sell, e.g. "dates" or "honey"."""
    holder = visitors.holder_from_cookie(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    return visitors.directory(db, q, category, area, visitors_welcome, pg.page, pg.page_size, holder)


@router.get("/passport")
def my_passport(request: Request, db: Session = Depends(get_db)):
    """This browser's saved producers, stamp count and level. Empty until the visitor scans or saves."""
    return visitors.passport(db, visitors.holder_from_cookie(db, request.cookies.get(visitors.PASSPORT_COOKIE)))


@router.get("/passport/orders")
def my_orders(request: Request, business_id: uuid.UUID | None = None, db: Session = Depends(get_db)):
    """Orders this passport placed, newest first; with business_id, only that shop's (the app's stamp details)."""
    from app.models import Order

    holder = _holder(request, db)
    if holder is None:
        return []
    stmt = (select(Order, BusinessProfile.name_en, BusinessProfile.name_ar)
            .join(BusinessProfile, BusinessProfile.id == Order.business_id)
            .where(Order.passport_holder_id == holder.id).order_by(Order.created_at.desc()).limit(100))
    if business_id is not None:
        stmt = stmt.where(Order.business_id == business_id)
    return [
        {"id": o.id, "reference": o.reference, "business_id": o.business_id, "business_name_en": name_en,
         "business_name_ar": name_ar, "items": o.items, "total_aed": o.total_aed, "status": o.status,
         "channel": o.channel, "created_at": o.created_at}
        for o, name_en, name_ar in db.execute(stmt).all()
    ]


PHOTO_MAX_CHARS = 300_000   # a ~220 KB image as base64; the app sends a 320px JPEG of ~30 KB
PHOTO_PREFIXES = ("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")


class PassportMeIn(In):
    display_name: str | None = Field(default=None, min_length=1, max_length=40)
    home_country: str | None = Field(default=None, pattern=r"^[A-Za-z]{2}$")
    photo: str | None = Field(default=None, max_length=PHOTO_MAX_CHARS)


@router.patch("/passport/me", dependencies=[Depends(ratelimit.limit("passport_me", 30, 600))])
def update_my_passport(data: PassportMeIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """The app's profile: the name, home country and photo on this passport's data page. Only fields sent change;
    "photo": "" or "home_country": "" removes it."""
    import base64
    import binascii

    sent = data.model_fields_set
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    if "display_name" in sent and data.display_name is not None:
        name = " ".join(data.display_name.split())
        if not name:
            raise ApiError(422, "VALIDATION_ERROR")
        holder.display_name = name
    if "home_country" in sent:
        holder.home_country = data.home_country.upper() if data.home_country else None
    if "photo" in sent:
        if not data.photo:
            holder.photo = None
        else:
            prefix = next((p for p in PHOTO_PREFIXES if data.photo.startswith(p)), None)
            if prefix is None:
                raise ApiError(422, "VALIDATION_ERROR")
            try:
                base64.b64decode(data.photo[len(prefix):], validate=True)
            except (binascii.Error, ValueError):
                raise ApiError(422, "VALIDATION_ERROR") from None
            holder.photo = data.photo
    db.commit()
    if new_cookie:
        _set_passport_cookie(response, holder)
    return visitors.passport(db, holder)


class StampIn(In):
    # What the app's camera read off the stall QR: the scan link ({APP_BASE_URL}/s/{token}) or the bare token.
    code: str = Field(min_length=10, max_length=300)


@router.post("/passport/stamps", dependencies=[Depends(ratelimit.limit("passport_stamp", 30, 60))])
def stamp_passport(data: StampIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """The Liwa Passport app's scanner: the same as opening /s/{token}, but answers with JSON instead of a redirect.
    Stamps this visitor's passport and follows the producer. `new` is false for a stall already stamped."""
    code = data.code.strip()
    token = code.rsplit("/s/", 1)[1].split("?", 1)[0] if "/s/" in code else code
    stall = qr.verify_token(db, token)
    if stall is None:
        raise ApiError(400, "SCAN_EXPIRED")
    business = attribution.active_business_or_404(db, stall.business_id)
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    new_stamp = visitors.stamp_at_stall(db, holder, stall)
    if new_cookie:
        _set_passport_cookie(response, holder)
    return {"new": new_stamp, "business_id": business.id, "business_name_en": business.name_en,
            "stall_label": stall.stall_label, "passport": visitors.passport(db, holder)}


@router.post("/passport/saved/{business_id}", status_code=204,
             dependencies=[Depends(ratelimit.limit("passport_save", 30, 60))])
def save_producer(business_id: uuid.UUID, request: Request, response: Response, db: Session = Depends(get_db)):
    b = attribution.active_business_or_404(db, business_id)
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    visitors.save(db, holder, b)
    if new_cookie:
        _set_passport_cookie(response, holder)


@router.delete("/passport/saved/{business_id}", status_code=204,
               dependencies=[Depends(ratelimit.limit("passport_save", 30, 60))])
def unsave_producer(business_id: uuid.UUID, request: Request, db: Session = Depends(get_db)):
    holder = visitors.holder_from_cookie(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    if holder is not None:
        visitors.unsave(db, holder, business_id)


# ------------------------------------------------------------------ guardian consent & certificate verification

@router.get("/consent/{token}", response_model=ConsentView,
            dependencies=[Depends(ratelimit.limit("consent", 30, 600))])
def view_consent(token: str, db: Session = Depends(get_db)):
    """What the guardian needs to decide. The link is one-time and expires after CONSENT_TOKEN_DAYS."""
    return consent_svc.view_by_token(db, token)


@router.post("/consent/{token}", dependencies=[Depends(ratelimit.limit("consent", 30, 600))])
def decide_consent(token: str, data: ConsentDecisionIn, db: Session = Depends(get_db)):
    c = consent_svc.decide(db, token, data.decision)
    return {"status": c.status}


@router.get("/verify/{code}", response_model=VerifyOut,
            dependencies=[Depends(ratelimit.limit("verify", 30, 60))])
def verify_certificate(code: str, db: Session = Depends(get_db)):
    return cert_svc.verify(db, code)


@top_level.get("/r/{code}")
def referral(code: str, request: Request, db: Session = Depends(get_db)):
    """Log a code visit, remember the code for 30 days, and send the visitor to the storefront."""
    ratelimit.enforce(f"r:{ratelimit.client_ip(request)}", 60, 60)
    cc = attribution.record_visit(db, code, request.headers.get("user-agent"), ratelimit.client_ip(request))
    if cc is None:
        return RedirectResponse("/", status_code=302)
    resp = RedirectResponse(f"/b/{cc.business_id}", status_code=302)
    resp.set_cookie(attribution.REF_COOKIE, cc.code, max_age=attribution.REF_COOKIE_DAYS * 86400, path="/",
                    httponly=True, samesite="lax", secure=get_settings().cookies_secure)
    return resp


DEMO_VISITOR = "Demo visitor"


@top_level.get("/demo/passport", include_in_schema=False)
def demo_passport(db: Session = Depends(get_db)):
    """Demo only (DEMO_MODE=true): use the seeded visitor who already has enough stamps for a discount."""
    from app.models import PassportHolder

    h = db.scalar(select(PassportHolder).where(PassportHolder.display_name == DEMO_VISITOR)) if get_settings().demo_mode else None
    if h is None:
        return RedirectResponse("/calendar", status_code=302)
    resp = RedirectResponse("/calendar?demo=1", status_code=302)
    _set_passport_cookie(resp, h)
    return resp


DEMO_STAMPS = 7   # with the seeded levels: Friend of Liwa, 15% off events, 3 stamps short of Liwa Ambassador


@router.post("/demo/passport", dependencies=[Depends(ratelimit.limit("demo_passport", 20, 600))])
def start_demo_passport(request: Request, response: Response, db: Session = Depends(get_db)):
    """Demo only (DEMO_MODE=true), for the Liwa Passport app: a passport of this browser's own that already holds
    DEMO_STAMPS stamps from this year's stalls, so a demo shows levels, discounts and tickets straight away.
    Unlike /demo/passport (one shared seeded visitor), every browser gets its own, so one person's bookings don't
    show up for the next. A browser whose passport already has stamps keeps it unchanged."""
    from app.models import FestivalEdition, Follow, Stall, Stamp

    if not get_settings().demo_mode:
        raise ApiError(404, "NOT_FOUND", what="demo")
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    if holder.email is not None:    # signed in to a real account: the demo gets a passport of its own, not theirs
        holder, new_cookie = visitors.ensure_holder(db, None)
    has_stamps = db.scalar(select(Stamp.id).where(Stamp.passport_holder_id == holder.id).limit(1)) is not None
    if not has_stamps:
        stalls = db.scalars(
            select(Stall).join(FestivalEdition, FestivalEdition.id == Stall.festival_edition_id)
            .join(BusinessProfile, BusinessProfile.id == Stall.business_id).join(User, User.id == BusinessProfile.user_id)
            .where(FestivalEdition.is_current.is_(True), Stall.is_active.is_(True), User.status == "active")
            .order_by(Stall.stall_label).limit(DEMO_STAMPS)
        ).all()
        if holder.display_name == visitors.DEFAULT_NAME:
            holder.display_name = "Demo visitor"
        now = now_utc()
        for i, s in enumerate(stalls):    # one a day or so over the past week, oldest first
            db.add(Stamp(passport_holder_id=holder.id, business_id=s.business_id, source="stall", stall_id=s.id,
                         festival_edition_id=s.festival_edition_id, stamped_at=now - timedelta(days=len(stalls) - i, hours=3)))
            if db.scalar(select(Follow.id).where(Follow.passport_holder_id == holder.id,
                                                 Follow.business_id == s.business_id)) is None:
                db.add(Follow(passport_holder_id=holder.id, business_id=s.business_id, source="stamp"))
        db.commit()
    _add_demo_orders(db, holder)
    if new_cookie:
        _set_passport_cookie(response, holder)
    return visitors.passport(db, holder)


def _add_demo_orders(db: Session, holder) -> None:
    """A stamp is given for a purchase, so every stamped shop in a demo passport gets a past, collected order there
    (bought just before the stamp). Shops that already have an order from this passport are left alone.
    Written straight to the table: no notification to the business, no creator code, no WhatsApp message."""
    from app.models import Order, Product, Stamp
    from app.services.common import money

    ordered = set(db.scalars(select(Order.business_id).where(Order.passport_holder_id == holder.id)).all())
    stamps = db.execute(
        select(Stamp.business_id, func.min(Stamp.stamped_at)).where(Stamp.passport_holder_id == holder.id)
        .group_by(Stamp.business_id).order_by(func.min(Stamp.stamped_at))
    ).all()
    for n, (business_id, stamped_at) in enumerate(stamps, start=1):
        if business_id in ordered:
            continue
        products = db.scalars(select(Product).where(Product.business_id == business_id, Product.is_available.is_(True))
                              .order_by(Product.price_aed).limit(2)).all()
        if not products:
            continue
        items = [{"product_id": str(p.id), "name": p.name_en or p.name_ar, "name_ar": p.name_ar,
                  "qty": 1 + (n + i) % 2, "unit_price": str(money(p.price_aed))}
                 for i, p in enumerate(products[: 1 + n % 2])]
        total = sum((money(it["unit_price"]) * it["qty"] for it in items), money(0))
        db.add(Order(business_id=business_id, customer_name=holder.display_name[:100], customer_phone="+971500000000",
                     passport_holder_id=holder.id, items=items, total_aed=money(total), channel="in_person",
                     status="fulfilled", reference=attribution._new_reference(db),
                     created_at=stamped_at - timedelta(minutes=10), confirmed_at=stamped_at - timedelta(minutes=5)))
        db.flush()
    db.commit()


@top_level.get("/s/{token}")
def scan_stall(token: str, request: Request, db: Session = Depends(get_db)):
    """A phone camera opens the stall QR: stamp the visitor's passport, follow the producer, show its storefront.

    The QR rotates every QR_STEP_SECONDS, so a photo of it stops working soon after."""
    ratelimit.enforce(f"s:{ratelimit.client_ip(request)}", 30, 60)
    stall = qr.verify_token(db, token)
    if stall is None:
        return RedirectResponse("/?scan=expired", status_code=302)
    try:
        attribution.active_business_or_404(db, stall.business_id)
    except ApiError:
        return RedirectResponse("/?scan=expired", status_code=302)
    holder, new_cookie = visitors.ensure_holder(db, request.cookies.get(visitors.PASSPORT_COOKIE))
    new_stamp = visitors.stamp_at_stall(db, holder, stall)
    resp = RedirectResponse(f"/b/{stall.business_id}?stamped={'new' if new_stamp else 'again'}", status_code=302)
    if new_cookie:
        _set_passport_cookie(resp, holder)
    return resp
