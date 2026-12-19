<p align="center"><img src="web/img/rawi-logo.svg" alt="Rawi" width="260"></p>
<p align="center"><em>From visitors to opportunity</em></p>

<h3 align="center"><a href="https://liwa-sui3.onrender.com/">▶ Open the live website</a></h3>

**Rawi** (راوي, Arabic for "storyteller") turns festival visitors into lasting income for the people of Al Dhafra. It connects the Liwa Festival's visitors with local farms and family businesses, and pays young people to tell their stories.

![Rawi's opening page, with a card for the organiser, local business and student](docs/images/opening-page.jpg)

## The idea

A festival brings crowds for a few days. When it ends, local businesses lose touch with those visitors, and young people miss out on the work it could have created. Rawi keeps the connection going:

1. A **local business** posts a paid gig.
2. A **student** meets the family, learns their story and creates content about it.
3. A **visitor** discovers the business, orders through the student's code or books a visit.
4. The business gets a sale, the student earns a fee and commission, and the **organiser** sees the impact.

## Try it in two minutes

Open **https://liwa-sui3.onrender.com/** and click a card. No sign-up or password is needed. If the site has been idle, the first load can take about a minute.

| Try this | What to look at |
|---|---|
| **Organiser** card | The festival dashboard, then **Approvals** |
| **Local business** card | The stall's live QR code, then **Gigs & internships** |
| **Student** card | **Explore** for paid work, then **My work** for codes and earnings |
| [Visitor with a passport](https://liwa-sui3.onrender.com/demo/passport) | The events calendar with a 15% discount from 7 stamps |
| [Certificate check](https://liwa-sui3.onrender.com/verify/LIWA-DEMO-CERT) | A student's volunteering certificate, verified online |

All people, businesses and figures in the demo are fictional.

## Features

### 🧭 Visitors: no account needed

- **Digital passport.** Scan a stall's QR code to collect a stamp and follow the business.
- **Rewards.** More stamps unlock higher levels, with up to 25% off event bookings. Hosts can add their own offers.
- **Year-round calendar.** Find and book farm visits, tours and workshops after the festival ends.
- **Online storefronts.** Read a business's story, browse its products and place an order.

![The events calendar](docs/images/calendar.jpg)

### 🌴 Local businesses

- **Shop.** Manage a public profile, products and orders.
- **Live stall QR code.** It changes every 20 seconds, so an old photo of it can't be used to collect stamps.
- **Gigs and internships.** Post paid work, choose applicants, and approve what they deliver.
- **Events.** Publish visits and workshops, then check guests in with their ticket codes.
- **Results.** See sales and what each creator is owed.

![The business portal](docs/images/business.jpg)

### 🎥 Students

- **Paid gigs.** Find work, hold a story session with the family, and submit the finished content.
- **Personal creator codes.** Earn commission on orders made through their link.
- **Internships and volunteering.** Log hours and earn certificates that anyone can verify online.
- **Portfolio and badges.** Finished work is added automatically.
- **Youth Ambassadors.** Selected students support and endorse creators in their area.

![The student portal, designed like a retro desktop](docs/images/student.jpg)

### 📊 Festival organisers

- **Dashboard.** Track footfall, stalls, orders and youth earnings, and download the data as CSV.
- **Approvals.** Review businesses, students, events and internships before they go live.
- **Payments.** See what students are owed and record what has been paid.
- **Safety.** Handle reports and review a full audit log.

![The organiser dashboard](docs/images/organiser.jpg)

## Keeping young people safe

- Students under 18 can't be approved until a **guardian gives consent**.
- Their story sessions must be in a **public place with a named supervisor**.
- Phone numbers, emails and social handles are **hidden in their chats**.
- Businesses never see a student's contact details, date of birth or guardian information.

## How it's built

| Part | Technology |
|---|---|
| Website | HTML, CSS and JavaScript, with no framework |
| Server | Python, FastAPI |
| Database | PostgreSQL on Supabase |
| Hosting | Docker on Render |
| Quality | 186 automated tests |

**Current limits:** payments are recorded, not processed. Notifications such as guardian consent links are logged, not sent. The website is in English, though content can be stored in both English and Arabic.

## For developers

The [technical guide](docs/TECHNICAL.md) covers running Rawi locally, all demo accounts, a full walkthrough, the API and the security rules. Photo credits are listed for the [demo media](scripts/demo_media/CREDITS.md) and [product images](web/img/products/CREDITS.md).
