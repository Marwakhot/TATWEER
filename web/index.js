"use strict";

const PORTAL = { organiser: "/organiser.html", business: "/business.html", student: "/creator.html" };
const go = (user) => { location.href = PORTAL[user.role]; };
const link = (text, onclick) => el("a", { href: "#", onclick: (e) => { e.preventDefault(); onclick(); } }, text);

// One-click demo logins (the seeded, fictional accounts from the README; every password is demo1234).
const DEMO_PASSWORD = "demo1234";
const DEMO = [
  ["Main roles", [
    ["Organiser", "Festival committee: approvals, payments, dashboard", "organiser@liwa.test"],
    ["Farm", "Nakheel Al Waha Farm: products, stall QR, gigs, events", "farm@liwa.test"],
    ["Student", "Adult creator: collaborations, earnings, certificate", "student@liwa.test"],
  ]],
  ["Other scenarios", [
    ["Student under 18", "Guardian consent approved; minor safety rules apply", "minor@liwa.test"],
    ["Craft workshop", "Bait Al Sadu: weaving workshops and crafts", "biz02@liwa.test"],
  ]],
  ["Waiting for approval", [
    ["Pending business", "Signed up, waiting for the organiser", "pending-biz1@liwa.test"],
    ["Pending student", "Adult, ready for the organiser to approve", "stu14@liwa.test"],
    ["Minor, consent pending", "Can't be approved until a guardian agrees", "stu08@liwa.test"],
  ]],
];

function demoLogins() {
  const box = el("div", { class: "demo-logins" });
  let n = 0;
  for (const [group, items] of DEMO) {
    box.append(el("p", { class: "demo-group" }, el("span", {}, group), el("i", {})),
      el("div", { class: "demo-grid" }, items.map(([title, desc, email]) =>
        button("", async () => go(await Liwa.login(email, DEMO_PASSWORD)), "demo-btn"))));
    const btns = box.lastChild.children;
    items.forEach(([title, desc, email], i) => {
      btns[i].append(el("b", {}, String(++n).padStart(2, "0")), el("strong", {}, title), el("span", {}, desc),
                     el("em", { "aria-hidden": "true" }, "→"));
      btns[i].title = email;
    });
  }
  return box;
}

// The card is demo-first for now: no email/password form, just one click into each seeded scenario.
function loginView() {
  show("auth",
    el("p", { class: "demo-eyebrow" }, "Liwa 2026 demo"),
    el("h2", { class: "demo-title" }, "Try the demo"),
    el("p", { class: "demo-lede" }, "Pick a seeded account and step straight in. One click, no password."),
    demoLogins(),
    el("p", { class: "switch" }, "New here? ", link("Create an account", chooseView)));
}

function chooseView() {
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
    go(await Liwa.register({ email: d.email, password: d.password, phone: d.phone, role: "business",
      business: { name_en: d.name_en, category: d.category } }));
  }));
}

function studentView() {
  signupShell("Join as a student", form([
    ["full_name", "Full name"], ["date_of_birth", "Date of birth", "date"],
    ["education_level", "Education", "select", ["school", "university"]],
    ["email", "Email", "email"], ["phone", "Phone"], ["password", "Password (8+ characters)", "password"],
  ], "Create student account", async (d) => {
    go(await Liwa.register({ email: d.email, password: d.password, phone: d.phone, role: "student",
      student: { full_name: d.full_name, date_of_birth: d.date_of_birth, education_level: d.education_level } }));
  }));
}

loginView();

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
if (Liwa.hasSession()) Liwa.refresh().then((ok) => { if (ok) go(Liwa.me()); });
