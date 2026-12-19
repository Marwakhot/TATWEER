"use strict";

const PORTAL = { organiser: "/organiser.html", business: "/business.html", student: "/creator.html" };
const go = (user) => { location.href = PORTAL[user.role]; };
const link = (text, onclick) => el("a", { href: "#", onclick: (e) => { e.preventDefault(); onclick(); } }, text);

// One-click demo logins (the seeded, fictional accounts from the README; every password is demo1234).
const DEMO_PASSWORD = "demo1234";
// Each portal has its own colour (themes.css); the demo cards use the same ones.
// The student card opens into a dark room (the board lights up from it on arrival): see board.js.
const COLOUR = { organiser: "#ffa805", business: "#0f8d7f", student: "#060403" };
const ROLES = [
  { key: "organiser", role: "organiser", title: "Organiser", who: "Festival committee", desc: "Approvals, payments and the festival dashboard",
    email: "organiser@liwa.test", hand: true },
  { key: "farm", role: "business", title: "Local business", who: "Nakheel Al Waha Farm", desc: "Products, a stall QR code, gigs and events",
    email: "farm@liwa.test", hand: true },
  { key: "student", role: "student", title: "Student", who: "Young creator", desc: "Collaborations, earnings and a certificate",
    email: "student@liwa.test" },
];
const MORE = [
  ["Student under 18", "Guardian consent approved; minor safety rules apply", "minor@liwa.test"],
  ["Craft workshop", "Bait Al Sadu: weaving workshops and crafts", "biz02@liwa.test"],
  ["Pending business", "Signed up, waiting for the organiser", "pending-biz1@liwa.test"],
  ["Pending student", "Adult, ready for the organiser to approve", "stu14@liwa.test"],
  ["Minor, consent pending", "Can't be approved until a guardian agrees", "stu08@liwa.test"],
];

// The chosen card's colour grows from its tile to fill the screen; the portal then opens in that colour
// (enter.js lifts the same colour away there). The login runs while the colour grows.
let entering = false;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function grow(fromEl, colour) {
  const r = fromEl.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const radius = parseFloat(getComputedStyle(fromEl).borderTopLeftRadius) || 0;
  const cover = el("div", { class: "who-cover", "aria-hidden": "true" });
  cover.style.background = colour;
  document.body.append(cover);
  const from = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round ${radius}px)`;
  const anim = cover.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }],
                             { duration: calm() ? 1 : 720, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" });
  return { done: anim.finished, undo: () => { anim.reverse(); anim.finished.then(() => cover.remove()); } };
}
async function enter(email, fromEl, colour) {
  if (entering) return;
  entering = true;
  document.body.classList.add("leaving");
  fromEl.closest(".who, .more-chip")?.classList.add("chosen");
  let g = colour ? grow(fromEl, colour) : null;
  try {
    const user = await Rawi.login(email, DEMO_PASSWORD);
    const c = COLOUR[user.role] || colour;
    if (!g) g = grow(fromEl, c);
    await g.done;
    try { sessionStorage.setItem("liwa-enter", c); } catch (e) { /* storage blocked: the portal just opens plainly */ }
    go(user);
  } catch (e) {
    g?.undo();
    entering = false;
    document.body.classList.remove("leaving");
    document.querySelectorAll(".chosen").forEach((n) => n.classList.remove("chosen"));
    flash(e.message || "Could not log in to the demo account.", true);
  }
}

function roleCard(r) {
  const tile = el("span", { class: "who-tile" });
  const card = el("button", { type: "button", class: `who who-${r.key}`, title: r.email,
                              "aria-label": `Enter the demo as the ${r.title.toLowerCase()}: ${r.who}` },
    el("span", { class: "who-art" },
      tile,
      el("img", { class: "who-body", src: `/img/demo/${r.key}.webp?v=10`, alt: "", draggable: "false" }),
      r.hand ? el("img", { class: "who-hand", src: `/img/demo/${r.key}-hand.webp?v=10`, alt: "", draggable: "false" }) : null,
      el("span", { class: "who-fx" }, el("i", {}), el("i", {}), el("i", {}))),
    el("span", { class: "who-label" },
      el("strong", {}, r.title),
      el("span", {}, el("b", {}, r.who), " · ", r.desc)));
  card.addEventListener("click", () => enter(r.email, tile, COLOUR[r.role]));
  return card;
}

function demoLogins() {
  const more = el("div", { class: "more-chips" }, MORE.map(([title, desc, email]) => {
    const chip = el("button", { type: "button", class: "more-chip", title: `${desc} (${email})` }, title);
    chip.addEventListener("click", () => enter(email, chip, null));
    return chip;
  }));
  return el("div", { class: "demo-logins" },
    el("div", { class: "who-row" }, ROLES.map(roleCard)),
    el("div", { class: "more" }, el("p", { class: "more-label" }, "More scenarios"), more));
}

// The card is demo-first for now: no email/password form, just one click into each seeded scenario.
function loginView() {
  document.getElementById("login").classList.add("is-demo");
  show("auth",
    el("div", { class: "demo-head" },
      el("p", { class: "demo-eyebrow" }, "Rawi 2026 · the demo"),
      el("h2", { class: "demo-title" }, "Who are you at the festival?"),
      el("p", { class: "demo-lede" }, "Pick a card and step straight in. One click, no password.")),
    demoLogins(),
    el("p", { class: "switch" }, "New here? ", link("Create an account", chooseView)));
}

function chooseView() {
  document.getElementById("login").classList.remove("is-demo");
  const option = (title, desc, onclick) =>
    el("button", { type: "button", class: "role-option", onclick }, el("strong", {}, title), el("span", {}, desc));
  show("auth",
    el("h2", {}, "Create an account"),
    el("p", { class: "muted" }, "Who are you signing up as?"),
    el("div", { class: "role-options" },
      option("Business", "A farm, shop, craft or local experience", businessView),
      option("Student", "A young creator looking for gigs and volunteering", studentView)),
    el("p", { class: "switch" }, "Just looking? ", link("Try the demo", loginView)));
}

function signupShell(title, f) {
  document.getElementById("login").classList.remove("is-demo");
  show("auth",
    el("p", { class: "back" }, link("← Back", chooseView)),
    el("h2", {}, title),
    f,
    el("p", { class: "switch" }, "Just looking? ", link("Try the demo", loginView)));
}

function businessView() {
  signupShell("Register your business", form([
    ["name_en", "Business name"],
    ["category", "Category", "select", ["farm", "date_grower", "food", "crafts", "family_business", "tour_guide", "experience", "other"]],
    ["email", "Email", "email"], ["phone", "Phone"], ["password", "Password (8+ characters)", "password"],
  ], "Create business account", async (d) => {
    go(await Rawi.register({ email: d.email, password: d.password, phone: d.phone, role: "business",
      business: { name_en: d.name_en, category: d.category } }));
  }));
}

function studentView() {
  signupShell("Join as a student", form([
    ["full_name", "Full name"], ["date_of_birth", "Date of birth", "date"],
    ["education_level", "Education", "select", ["school", "university"]],
    ["email", "Email", "email"], ["phone", "Phone"], ["password", "Password (8+ characters)", "password"],
  ], "Create student account", async (d) => {
    go(await Rawi.register({ email: d.email, password: d.password, phone: d.phone, role: "student",
      student: { full_name: d.full_name, date_of_birth: d.date_of_birth, education_level: d.education_level } }));
  }));
}

loginView();
// "/#login" (where logging out lands) opens the page at the top: the demo is the first screen, under the bar.
if (location.hash === "#login") addEventListener("load", () => {
  scrollTo(0, 0);
  history.replaceState(null, "", "/");   // drop the hash, so a refresh plays the intro again
});
// Coming back with the browser's Back button after picking a card: undo the colour that grew over the page.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  document.querySelectorAll(".who-cover").forEach((n) => n.remove());
  document.querySelectorAll(".chosen").forEach((n) => n.classList.remove("chosen"));
  document.body.classList.remove("leaving");
  entering = false;
});

// Chapters: the pillars rise in as they scroll into view. (Kept here, not inline in the page:
// the site's Content-Security-Policy blocks inline scripts.)
(() => {
  const nodes = document.querySelectorAll(".pillar, .chapters-head, .reveal");
  if (!("IntersectionObserver" in window)) { nodes.forEach((n) => n.classList.add("seen")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }),
                                     { threshold: 0.12 });
  nodes.forEach((n) => io.observe(n));
})();

// A stall QR scan that has expired (the code changes every few seconds) or is no longer valid lands here
// as /?scan=expired: say so, instead of showing the home page with no explanation. The message stays.
if (new URLSearchParams(location.search).get("scan") === "expired") {
  const f = document.getElementById("flash");
  if (f) {
    f.className = "flash error";
    f.replaceChildren(
      el("div", {}, "That stall QR code has expired or is no longer valid. Scan the code on the stall's screen again."),
      el("div", { lang: "ar", dir: "rtl" }, "انتهت صلاحية رمز QR الخاص بالكشك أو لم يعد صالحاً. امسح الرمز الظاهر على شاشة الكشك مرة أخرى."));
    document.getElementById("login")?.scrollIntoView({ block: "center" });
  }
  history.replaceState(null, "", location.pathname + location.hash);
}

// Already logged in? Go straight to the portal.
// Only resume a session this browser actually started (an anonymous visit makes no refresh call).
if (Rawi.hasSession()) Rawi.refresh().then((ok) => { if (ok) go(Rawi.me()); });
