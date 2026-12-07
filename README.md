# Rawi: backend

The Rawi website backend has three portals: **organisers** (festival committee), **businesses** (farms, craft makers, guides) and **young creators** (students). There are also public pages for storefronts, guardian consent and certificate verification.

The stack is FastAPI, PostgreSQL 16 (local Docker or Supabase), SQLAlchemy 2 and Alembic. The pages in `/web` are a throwaway UI that only exercises the API.

- API docs (Swagger): http://localhost:8000/docs
- Throwaway UI: http://localhost:8000

---

## 1. Run it

You need Docker Desktop (Windows/macOS) or Docker Engine with the compose plugin (Linux). Nothing else needs to be installed on the host.

| Step | Linux / macOS | Windows (PowerShell) |
|---|---|---|
| Create `.env` (generates a random `JWT_SECRET`) | `make env` | `./tasks.ps1 env` |
| Build and start the DB and API | `make up` | `./tasks.ps1 up` |
| Create the tables, then load the demo data | `make reset` | `./tasks.ps1 reset` |
| Run the whole demo loop through the API | `make demo` | `./tasks.ps1 demo` |
| Run the test suite | `make test` | `./tasks.ps1 test` |
| Follow the API logs (the outbox prints notifications here) | `make logs` | `./tasks.ps1 logs` |
| Stop | `make down` | `./tasks.ps1 down` |

If PowerShell blocks the script, run `Set-ExecutionPolicy -Scope Process Bypass` once in that window.

`make reset` drops every table, re-runs all migrations and reseeds. Use it whenever you want a fresh demo.

Ports are bound to localhost only: the API is at `127.0.0.1:8000` and Postgres at `127.0.0.1:5433` (user `rawi`, password `rawi`, database `rawi`; tests use `rawi_test`).

---

## 2. Demo logins

The password for every account is **`demo1234`**. All seed data is fictional.

| Role | Email | Notes |
|---|---|---|
| Organiser | `organiser@rawi.test` | also `organiser2@rawi.test` (Arabic UI preference) |
| Business | `farm@rawi.test` | Nakheel Al Waha Farm: products, a stall with a QR code, gigs, events, orders |
| Business | `biz02@rawi.test` … `biz12@rawi.test` | farms, a craft workshop, 2 tour guides and more |
| Student (adult) | `student@rawi.test` | collaborations, codes, earnings, verified hours, a certificate |
| Student (under 18) | `minor@rawi.test` | approved guardian consent; the minor safeguarding rules apply |
| Pending approval | `pending-biz1@rawi.test`, `pending-biz2@rawi.test` | businesses waiting for the organiser |
| Pending approval | `stu14@rawi.test`, `stu15@rawi.test` | adult students waiting for the organiser |
| Pending approval | `stu08@rawi.test` | a minor whose guardian consent is still pending, so the organiser can't approve them yet |

A certificate to verify is at http://localhost:8000/verify/RAWI-DEMO-CERT.

---

## 3. Demo script

This is the full loop: **organiser approves → business posts a gig → student applies → story session → deliverable approved → order through the creator code → earnings marked paid → dashboard updates.**

**Automated:** run `make reset`, then `make demo`. This runs every step below through the real API and prints what happened, ending with the dashboard numbers before and after.

**By hand in the browser** (start with `make reset`; use a private window per account, or log out between steps):

1. **Organiser approves a student.** Log in as `organiser@rawi.test` and open **Approvals**. Approve `stu14@rawi.test` (Fatima). Then try `stu08@rawi.test`: it's refused with *"guardian consent required"*.
   - Before you start, note these on the **Dashboard** tab (overview section): *active students* and *youth earnings*.
2. **Business posts a gig.** Log in as `farm@rawi.test` and open **Gigs**.
   - Create a gig with skills `video`, fee 400 and commission 10, then click **Open**.
3. **Student applies.** Log in as `stu14@rawi.test` and open the **Gig board**. Filter on `video` and click **Apply**.
4. **Business accepts.** As the farm, open **Gigs → Applicants** and click **Accept**.
   - This creates the collaboration, the creator code and a message thread in one transaction.
   - Any other applicants are rejected automatically.
5. **Story session.** As the student, open **Collaborations** and schedule the session (public place, supervisor). Then **Submit notes** with heritage topics.
   - As the farm, open **Collaborations** and click **Confirm**.
   - The session completes and badges are awarded (`storyteller_1`, `heritage_*`).
6. **Deliverable.** As the student, submit an https post link. As the farm, click **Approve**. Approval creates:
   - the gig fee earning (owed),
   - a content post on the farm's public page,
   - a portfolio item.
7. **Order through the creator code.** As the student, open **Codes** and copy the share link (`/r/<CODE>`). Open it in a fresh private window and place an order on the storefront.
   - No code is typed: the `rawi_ref` cookie attributes the order.
   - As the farm, open **Orders** and click **Confirm**. A commission earning is created.
8. **Earnings marked paid.** As the organiser, open **Payments**, filter `owed`, select the student's earnings and mark them paid (funding source `committee`). The audit log records it.
   - A business can also mark its own earnings paid from its **Payments** tab.
9. **Dashboard updates.** Back on the **Dashboard** tab, *active students* has gone up by 1, and youth earnings paid have gone up by the fee plus the commission.

> **Dashboard note: current edition vs past edition.** The dashboard defaults to the **current** festival edition, and in the seed data that edition is happening now (its dates span today). Metrics defined as "after the festival ended" are therefore zero for it by definition: return visits and post-festival orders, and the return rate built from them.
>
> The seed puts rich after-festival data on the **past** edition. Pick it in the Dashboard tab's edition selector, or call `GET /api/v1/organiser/dashboard/returns?edition_id=<past edition id>`. It shows a return rate of about 28%, about 30 post-festival orders and the creator-code share. The visitor loop funnel (stamps → follows → orders) is populated for the current edition.

---

## 4. Using Supabase (database only)

The FastAPI auth, Alembic migrations and API stay exactly the same. Supabase only hosts PostgreSQL.

1. Create a Supabase project and open **Connect**. Copy the **Session pooler** connection string (port 5432; it works over IPv4).
2. In `.env`, set `DATABASE_URL` to that string, making two changes:
   - change the prefix to **`postgresql+psycopg://`**,
   - add `?sslmode=require` at the end.

   ```
   DATABASE_URL=postgresql+psycopg://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
   Never commit `.env`; it's git-ignored. The transaction pooler (port 6543) also works, because prepared statements are disabled, but use the session pooler for migrations.
3. Create the tables: `make migrate` (`./tasks.ps1 migrate`). The second migration also:
   - enables Row Level Security on every table, with **no policies**,
   - revokes table access from Supabase's `anon` and `authenticated` roles.

   As a result, Supabase's auto-generated Data API (and the anon key) can read nothing. All access goes through this API, which connects as the table owner.
4. Optionally load the demo data: `make seed` (`./tasks.ps1 seed`).
5. **Tests always use the local Docker database** (`rawi_test`). The test suite refuses to run against any database whose name doesn't end in `_test`, so it can never wipe Supabase.

Uploaded files stay on the API server's disk (the `uploads` Docker volume at `/data/uploads`), not in Supabase Storage. When you deploy, give the API a persistent volume.

When you deploy behind https, set `APP_BASE_URL=https://your-domain`. Cookies then become `Secure`, HSTS is sent, and the consent, share and verify links use that domain.

---

## 5. For the front-end build

- **Auth.**
  - `POST /api/v1/auth/login` returns `access_token` (a JWT valid for 15 minutes) and the user.
  - Keep the access token in memory and send it as `Authorization: Bearer …`.
  - The refresh token is set as an httpOnly `SameSite=Strict` cookie scoped to `/api/v1/auth`.
  - Call `POST /api/v1/auth/refresh` (no body) to get a new access token. Each refresh rotates the cookie, which is valid for 7 days.
  - Reusing an old refresh token revokes every session for that user.
  - `web/api.js` shows the whole pattern in about 70 lines.
- **Errors** are always `{"error": {"code": "SOME_CODE", "message": "…"}}`.
  - The message is localised (en/ar) from the user's `preferred_lang`, or `Accept-Language` when logged out.
  - Validation errors (422) add `details`.
  - Write UI logic against `code`, not `message`.
- **Lists** take `?page=&page_size=` (max 100) and return `{items, total, page, page_size}`.
- **Numbers.** Money, hours, percentages and ratios are **decimal strings** (`"300.00"`), never floats.
  - Datetimes are ISO 8601 UTC.
  - Day boundaries (e.g. "today", dashboard days) use Asia/Dubai.
- **Bilingual content** comes as `*_en` / `*_ar` pairs. At least one of each pair is required.
- **Statuses.** `pending` and `rejected` accounts can only use their profile, notifications and `POST /api/v1/me/resubmit` (after rejection). `GET /api/v1/me` shows `status` and the organiser's `status_note`.
- **Uploads.** `POST /api/v1/uploads` (multipart: `kind`=`image`|`private_doc`, `file`):
  - 5 MB limit; jpg, png or webp (private documents may also be pdf);
  - the type is checked from the file's bytes, and images are re-encoded with metadata stripped.
  - Images are public at `/uploads/…`.
  - Private documents (enrolment proof) are served from `/api/v1/files/{id}` to the owner and organisers only.
- **Stall QR.** `GET /api/v1/business/stalls/{id}/qr/current` returns the rotating token, its PNG and `expires_in`. Poll it about every 5 seconds.
- **Public pages** to rebuild:
  - `/b/{business_id}` (storefront and order form),
  - `/r/{code}` (sets the attribution cookie and redirects),
  - `/consent/{token}` (guardian decision),
  - `/verify/{code}` (certificate check).

---

## 6. What is enforced in the API

- **Roles and status.** Every portal router returns 403 `WRONG_ROLE` for the wrong role and 403 `ACCOUNT_NOT_ACTIVE` for pending or rejected accounts (except the profile endpoints).
  - Suspended accounts can't log in, and an account's status is re-checked on every request.
  - Organisers can't self-register.
- **Minors** (computed from date of birth, Asia/Dubai):
  - Guardian consent goes through a one-time link that expires in 7 days; only its hash is stored. An organiser can't approve a minor without approved consent.
  - Revoking consent returns the account to `pending` and withdraws open applications.
  - Story sessions must be in a public place with a named supervisor.
  - The guardian is notified (through the outbox) on collaboration acceptance, story session scheduling and volunteer approval.
  - Creator codes for minors don't contain their name.
- **Messages.** Contact details are redacted: phones (Western and Arabic-Indic digits, spaced or dashed), emails, @handles, wa.me / t.me / Instagram / Snapchat links, and numbers of 7+ digits written out in words.
  - For adults, only phones and emails are redacted.
  - Redactions are flagged on the message and written to the audit log.
- **Privacy.**
  - Businesses never receive a student's phone, email, date of birth, enrolment proof or guardian details; separate response schemas do this.
  - `qr_secret`, password hashes and token hashes never leave the server.
- **Reports.** 3 or more open reports flag a user in the organiser's queue. Nobody is ever suspended automatically.
- **Audit log.** Approvals, rejections, suspensions, consent changes, payment marking, report resolutions and redactions are all audited.
- **Money.**
  - Order totals are computed from database prices, never from the client.
  - A creator code is only honoured for its own business.
  - Confirming an order creates the commission; cancelling it voids any unpaid commission.
  - Acceptance, order confirmation, deliverable approval and check-in each run as one transaction.
- **Hardening.**
  - argon2 passwords.
  - Login lockout after 5 failures per email in 15 minutes, with uniform timing for unknown emails.
  - In-memory rate limits on login, register, refresh, orders, consent, verify and uploads.
  - Strict security headers and CSP (only `/docs` is looser).
  - CSV exports are protected against formula injection.
  - Row Level Security is enabled on every table.

---

## 7. Decisions not covered by the brief

These were either confirmed with the product owner or are small calls made during the build.

| Topic | Decision |
|---|---|
| Uploads | Local disk volume. Images are public; enrolment proof is private. 5 MB limit, jpg/png/webp/pdf, checked by content. |
| Refresh token | httpOnly cookie (also returned in the JSON body for non-browser clients) |
| Minimum student age | 13 |
| Accepting an applicant | Other pending applications and invitations for the gig are rejected automatically, and those students are notified |
| Editing a published event | Goes back to `pending` for re-approval |
| Rejected accounts | Can log in, see the organiser's note, edit their profile and resubmit |
| Business payouts | A business can mark its **own** creators' earnings paid; this is audited |
| Story session completion | Completes once the student has submitted notes **and** the business has confirmed, in either order |
| Gig deadlines | Gigs past their deadline are hidden from the board and can't be applied to |
| Repeat guardian request | Sending a new consent request replaces a pending one; the old link stops working |
| Certificates | A snapshot of all hours verified up to the issue time. Asking again without new hours returns the same certificate. The PDF is regenerated if it goes missing. |
| Creator codes | One per student and business, reused across gigs; it carries the latest gig's commission rate |

---

## 8. Layout and tests

```
app/
  main.py            app, error envelope, security headers, page routes, outbox worker
  config.py, db.py, errors.py, ratelimit.py, i18n/{en,ar}.json
  auth/              hashing, JWT, role/status dependencies
  models/            SQLAlchemy models (all of brief §5)
  schemas/           request/response models (separate per audience)
  services/          all business logic (routers only validate, call services, shape responses)
  routers/           auth, shared (threads/reports), files, public, organiser/, business/, creator/
alembic/             migrations (initial schema + RLS lockdown)
scripts/seed.py      demo data;  scripts/demo_flow.py  the end-to-end demo
tests/               pytest + httpx AsyncClient against a real Postgres (rawi_test)
web/                 throwaway UI
```

`make test` runs the full suite. It covers:
- auth and permissions on every router;
- approvals and consent;
- QR rotation and tampering;
- the gig flow end to end, including the minor rules;
- attribution and commissions;
- redaction;
- privacy of business-facing student data;
- events and idempotent check-in;
- volunteering, certificates, verification and badge thresholds;
- dashboard numbers against hand-computed fixtures;
- RLS on every table, and a translation for every error code.
