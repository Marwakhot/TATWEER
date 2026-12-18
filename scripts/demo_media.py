"""Sample pictures for the demo students: illustrated avatars and portfolio work. All fictional.

Usage:  python -m scripts.demo_media        (after scripts.seed; safe to run again)

Only touches the seeded @liwa.test students, and never replaces a photo or portfolio item that's already there."""

import sys
from pathlib import Path

from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import PortfolioItem, StudentProfile, User
from app.services import uploads

MEDIA = Path(__file__).parent / "demo_media"

# login name -> (bio in English, bio in Arabic, [(picture, title)])
PEOPLE: dict[str, tuple[str | None, str | None, list[tuple[str, str]]]] = {
    "student": (None, None, [("liwa-festival", "Race day at Liwa Festival"), ("liwa-fort", "Liwa Fort at sunset")]),
    "minor": (None, None, [("weaving", "Threads of Sadu"), ("sarab", "Morning dunes")]),
    "stu03": (None, None, [("liwa-race", "Dune race clip")]),
    "stu04": (None, None, [("coffee", "Gahwa poster series")]),
    "stu05": (None, None, [("camel", "Caravan short film")]),
    "stu06": (None, None, [("honey", "The honey seller's story")]),
    "stu07": (None, None, [("liwa-camels", "On the road to Liwa")]),
    "stu09": ("I film fast things in slow motion: camels, cars and everyone who loves them.",
              "أصوّر الأشياء السريعة ببطء: الهجن والسيارات وكل من يحبها.",
              [("liwa-festival", "Camel race, Liwa Festival"), ("liwa-race", "Night run up the dune"), ("camel", "Caravan at noon")]),
    "stu10": ("I write and voice the stories our grandparents tell over coffee.",
              "أكتب وأروي بصوتي قصص أجدادنا على فنجان قهوة.",
              [("coffee", "Gahwa: a voiceover story"), ("liwa-dates", "Names of our dates")]),
    "stu11": ("Designer. I turn Sadu patterns and old fort walls into posters and packaging.",
              "مصمم أحوّل نقوش السدو وجدران القلاع إلى ملصقات وتغليف.",
              [("weaving", "Sadu pattern study"), ("liwa-fort", "Fort poster"), ("honey", "Honey jar label")]),
    "stu12": ("Photographer chasing the last ten minutes of light over the dunes.",
              "مصورة ألاحق آخر عشر دقائق من الضوء فوق الكثبان.",
              [("liwa-sunset", "Last light, Liwa"), ("sarab", "Empty Quarter"), ("potter", "The potter's hands"), ("liwa-dates", "Rutab season")]),
    "stu13": ("Short films about the makers of Sila and the roads between them.",
              "أفلام قصيرة عن حرفيي السلع والطرق بينهم.",
              [("potter", "Clay: a one-minute film"), ("liwa-camels", "Road to Liwa")]),
    "stu08": (None, None, []), "stu14": (None, None, []), "stu15": (None, None, []),
}


def main() -> None:
    if "@db:5432/" not in get_settings().database_url and "--shared" not in sys.argv:
        sys.exit("DATABASE_URL isn't the local Docker database. Add --shared to change the team's database.")
    db = SessionLocal()
    try:
        for login, (bio_en, bio_ar, work) in PEOPLE.items():
            row = db.execute(select(User, StudentProfile).join(StudentProfile, StudentProfile.user_id == User.id)
                             .where(User.email == f"{login}@liwa.test")).first()
            if row is None:
                continue
            user, student = row

            def picture(name: str, owner: User = user) -> str:  # bind this iteration's user
                return uploads.public_url(uploads.save_upload(db, owner, "image", (MEDIA / f"{name}.jpg").read_bytes()))

            def gone(url: str | None) -> bool:
                # No picture yet, or its file is missing (e.g. a host whose disk is wiped on every restart).
                if not url:
                    return True
                if not url.startswith("/uploads/"):
                    return False
                try:
                    uploads.find_public_image(db, url.rsplit("/", 1)[1])
                    return False
                except Exception:
                    return True

            if gone(student.avatar_url):
                student.avatar_url = picture(f"avatar-{login}")
            # Only replace the seed's placeholder bio.
            if bio_en and (not student.bio_en or student.bio_en.startswith("I love telling stories about")):
                student.bio_en, student.bio_ar = bio_en, bio_ar
            items = db.scalars(select(PortfolioItem).where(PortfolioItem.student_id == student.id)).all()
            work_titles = {title for _, title in work}
            for item, name in zip([i for i in items if i.title not in work_titles and gone(i.thumbnail_url)],
                                  ("liwa-dates", "coffee"), strict=False):
                item.thumbnail_url = picture(name)
            by_title = {i.title: i for i in items}
            for name, title in work:
                item = by_title.get(title)
                if item is None:
                    url = picture(name)
                    db.add(PortfolioItem(student_id=student.id, title=title, url=url, thumbnail_url=url))
                elif gone(item.url):
                    item.url = item.thumbnail_url = picture(name)
            db.commit()
        print("Sample pictures added (missing ones put back).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
