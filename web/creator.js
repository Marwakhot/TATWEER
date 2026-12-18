// Young creators portal: one function per section. Building blocks and translations are in creator-ui.js.
"use strict";

const C = "/api/v1/creator";
const SKILLS = ["video", "photography", "copywriting_ar", "copywriting_en", "design", "editing", "voiceover"];
const PLATFORMS = ["instagram", "tiktok", "snapchat", "youtube", "x"];
const TOPICS = ["farming", "dates", "water", "crafts", "family_history", "camels", "falconry", "food", "other"];
const AREAS = ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"];
const opts = (list) => list.map((k) => [k, label(k)]);

let PENDING_THREAD = null; // a conversation to open on the messages page
const openThread = (id) => { PENDING_THREAD = id; go("messages"); };

let ME = null;      // account
let PROFILE = null; // student profile

// key -> [nav label, page title, one-line description]
const SECTIONS = {
  home: () => [t("Home", "الرئيسية"), t(`Hello, ${firstName()}`, `مرحباً ${firstName()}`), ""],
  gigs: () => [t("Gigs", "المهام"), t("Explore", "استكشف"), t("Paid work telling the stories of Al Dhafra's farms and family businesses.", "عمل مدفوع لرواية قصص مزارع الظفرة ومشاريعها العائلية.")],
  collabs: () => [t("My gigs", "مهامي"), t("My work", "أعمالي"), t("Every gig you've been chosen for, from the story session to the final rating.", "كل مهمة تم اختيارك لها، من جلسة القصة حتى التقييم.")],
  codes: () => [t("My codes", "أكوادي"), t("My work", "أعمالي"), t("Put your code in posts, captions and bios. Every visit and order it brings is credited to you.", "ضع الكود في منشوراتك ونبذتك. كل زيارة وطلب يأتي من خلاله يُحسب لك.")],
  earnings: () => [t("Earnings", "الأرباح"), t("My work", "أعمالي"), t("Gig fees and commission, owed and paid.", "أجور المهام والعمولات، المستحقة والمدفوعة.")],
  heritage: () => [t("Stories and badges", "القصص والأوسمة"), t("My portfolio", "معرض أعمالي"), t("Sit down with a farmer or maker. Ask about their family, their land and what has changed. What you learn becomes your content.", "اجلس مع مزارع أو حرفي، واسأل عن عائلته وأرضه وما تغيّر. ما تتعلمه يصبح محتواك.")],
  volunteering: () => [t("Events", "الفعاليات"), t("Explore", "استكشف"), t("Help tour guides and heritage hosts, and turn your hours into a certificate.", "ساعد المرشدين ومضيفي التراث، وحوّل ساعاتك إلى شهادة.")],
  portfolio: () => [t("My work and about me", "أعمالي ونبذة عني"), t("My portfolio", "معرض أعمالي"), t("Show businesses what you can do. Finished gigs are added for you.", "تراه المشاريع عند تقديمك. وتُضاف المهام المكتملة تلقائياً.")],
  internships: () => [t("Internships", "التدريب"), t("Explore", "استكشف"), t("Paid placements with farms, families and guides across Al Dhafra, many funded by the festival committee.", "تدريب مدفوع مع المزارع والعائلات والمرشدين في الظفرة، وكثير منه بتمويل من لجنة المهرجان.")],
  ambassador: () => [t("Youth Ambassadors", "سفراء الشباب"), t("Meet the creators", "تعرّف على المبدعين"), t("Ambassadors lead the young people of their area: they welcome new creators, endorse students and mentor interns.", "يقود السفراء شباب منطقتهم: يرحبون بالمبدعين الجدد، ويزكّون الطلاب، ويرشدون المتدربين.")],
  creators: () => [t("Creators", "المبدعون"), t("Meet the creators", "تعرّف على المبدعين"), t("See what other young people in Al Dhafra are making.", "شاهد ما يصنعه شباب الظفرة الآخرون.")],
  messages: () => [t("Messages", "الرسائل"), t("Messages", "الرسائل"), t("Your chats with the businesses you work with.", "محادثاتك مع المشاريع التي تعمل معها.")],
  profile: () => [t("Profile", "الملف"), t("Your profile", "ملفك الشخصي"), t("What businesses see when they look for a creator.", "ما تراه المشاريع عند البحث عن صانع محتوى.")],
};
// The bottom navigation: [icon and main section, name, sections shown as tabs at the top of the page].
const NAV = () => [
  ["home", t("Home", "الرئيسية"), ["home"]],
  ["gigs", t("Explore", "استكشف"), ["gigs", "volunteering", "internships"]],
  ["collabs", t("My work", "أعمالي"), ["collabs", "codes", "earnings"]],
  ["portfolio", t("Portfolio", "معرضي"), ["portfolio", "heritage"]],
  ["creators", t("Creators", "المبدعون"), ["creators", "ambassador"]],
];
const navItems = () => (ME.status === "active" ? NAV() : [["home", t("Home", "الرئيسية"), ["home"]], ["profile", t("Profile", "الملف"), ["profile"]]]);
const canOpen = (key) => (ME.status === "active" ? key in SECTIONS : ["home", "profile"].includes(key));
const firstName = () => PROFILE.full_name.split(" ")[0];

// ------------------------------------------------------------------ the five steps of a gig
const STEPS = () => [
  [t("Posted", "النشر"), t("A business posts a gig or invites you. It says what's needed, where it goes, the deadline and the pay.", "ينشر المشروع مهمة أو يدعوك، ويوضح المطلوب ومكان النشر والموعد والأجر.")],
  [t("Chosen", "الاختيار"), t("You apply. The business looks at your profile, portfolio and ratings.", "تتقدم للمهمة، ويطّلع المشروع على ملفك وأعمالك وتقييماتك.")],
  [t("Story session", "جلسة القصة"), t("Before making anything, you meet the owner and learn their history, land and methods.", "قبل البدء، تلتقي صاحب المشروع لتتعرف على تاريخه وأرضه وطريقة عمله.")],
  [t("Create and post", "الإنشاء والنشر"), t("You make the content, post it, and submit the links here.", "تصنع المحتوى وتنشره ثم ترسل الروابط هنا.")],
  [t("Approve and rate", "الموافقة والتقييم"), t("The business approves, your fee is recorded, and your code keeps earning.", "يوافق المشروع، ويُسجل أجرك، ويستمر الكود في الكسب.")],
];
// Index of the step in progress; 5 means all done.
const stepOf = (c) => ({ story_session: 2, creating: 3, changes_requested: 3, submitted: 4, approved: 5 }[c.status] ?? 0);
function tracker(c) {
  const at = stepOf(c);
  return el("ol", { class: "y-track" }, STEPS().map(([name], i) =>
    el("li", { class: i < at ? "done" : i === at ? "now" : "", "aria-current": i === at ? "step" : undefined },
      el("i", { "aria-hidden": "true" }, i < at ? "✓" : String(i + 1)), el("span", {}, name))));
}
function howItWorks() {
  return el("ol", { class: "y-steps" }, STEPS().map(([name, text], i) =>
    el("li", {}, el("i", { "aria-hidden": "true" }, String(i + 1)), el("div", {}, el("strong", {}, name), p("muted", text)))));
}
const gigTitle = (c) => pick(c.gig, "title") || t("Gig", "مهمة");
const needs = (d) => `${d.count} × ${label(d.type)} · ${label(d.platform)}`;
const liveSession = (c) => c.story_sessions.find((s) => s.status === "scheduled");

// What to do next on a collaboration, or null if it's the business's turn.
function nextFor(c) {
  const s = liveSession(c), biz = bizName(c.business);
  if (c.status === "story_session" && !s) return t(`Arrange your story session with ${biz}`, `رتّب جلسة القصة مع ${biz}`);
  if (c.status === "story_session" && !s.student_submitted_at)
    return new Date(s.scheduled_at) > new Date() ? t(`Story session with ${biz}: ${dayTime(s.scheduled_at)}`, `جلسة القصة مع ${biz}: ${dayTime(s.scheduled_at)}`)
      : t(`Write up what you learned from ${biz}`, `اكتب ما تعلمته من ${biz}`);
  if (c.status === "creating") return t(`Make and post your content for ${biz}`, `اصنع وانشر المحتوى لـ ${biz}`);
  if (c.status === "changes_requested") return t(`${biz} asked for changes`, `${biz} طلب تعديلات`);
  if (c.status === "approved" && !c.my_rating) return t(`Rate your work with ${biz}`, `قيّم عملك مع ${biz}`);
  return null;
}

// Floating stickers around the avatar (drawn in SVG, so they stay sharp at any size).
const STICKERS = [
  ["p-s1", `<svg viewBox="0 0 40 40"><path d="M20 2l5.3 11.6 12.7 1.4-9.5 8.6 2.7 12.5L20 29.6 8.8 36.1l2.7-12.5L2 15l12.7-1.4z" fill="#ffd45c" stroke="#1d1a16" stroke-width="2.2" stroke-linejoin="round"/></svg>`],
  ["p-s2", `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="28" fill="#1d1a16"/><circle cx="30" cy="30" r="20" fill="none" stroke="#3a3530" stroke-width="1.4"/><circle cx="30" cy="30" r="9" fill="#ff8a3d"/><circle cx="30" cy="30" r="2" fill="#1d1a16"/></svg>`],
  ["p-s3", `<svg viewBox="0 0 64 40"><ellipse cx="22" cy="20" rx="18" ry="16" fill="#fff8ea" stroke="#1d1a16" stroke-width="2.2"/><ellipse cx="44" cy="20" rx="18" ry="16" fill="#fff8ea" stroke="#1d1a16" stroke-width="2.2"/><circle cx="24" cy="22" r="6.5" fill="#1d1a16"/><circle cx="46" cy="22" r="6.5" fill="#1d1a16"/></svg>`],
  ["p-s4", `<svg viewBox="0 0 40 60"><rect x="15" y="4" width="10" height="52" rx="5" fill="#3f8f4f" stroke="#1d1a16" stroke-width="2"/><path d="M15 30h-8c-4 0-4-10-1-12M25 22h8c4 0 4 10 1 12" fill="none" stroke="#3f8f4f" stroke-width="9" stroke-linecap="round"/><path d="M15 30h-8c-4 0-4-10-1-12M25 22h8c4 0 4 10 1 12" fill="none" stroke="#1d1a16" stroke-width="1.6" stroke-linecap="round"/></svg>`],
  ["p-s5", `<svg viewBox="0 0 60 60"><circle cx="22" cy="30" r="14" fill="#8a4a1c" stroke="#1d1a16" stroke-width="2.2"/><circle cx="42" cy="22" r="12" fill="#a85d28" stroke="#1d1a16" stroke-width="2.2"/><circle cx="40" cy="44" r="11" fill="#7a3c14" stroke="#1d1a16" stroke-width="2.2"/></svg>`],
  ["p-s6", `<svg viewBox="0 0 40 36"><path d="M20 33C6 22 2 14 8 8c4-4 9-2 12 2 3-4 8-6 12-2 6 6 2 14-8 25z" fill="#ff5a4a" stroke="#1d1a16" stroke-width="2.2" stroke-linejoin="round"/></svg>`],
];
function profileHero(pic, photo) {
  const first = firstName();
  const handle = "@" + (first.toLowerCase().replace(/[^a-z0-9]/g, "") || "creator");
  const stat = (n, text) => div("p-stat", el("b", {}, num(n)), el("span", {}, text));
  const pill = (text, tone) => el("span", { class: "p-pill " + tone }, text);
  return el("section", { class: "p-hero", "aria-label": t("Your profile", "ملفك الشخصي") },
    el("div", { class: "p-stickers", "aria-hidden": "true" }, STICKERS.map(([cls, svg]) => { const s = el("span", { class: "p-stk " + cls }); s.innerHTML = svg; return s; })),
    div("p-avatar", pic),
    el("h1", { class: "p-name" }, t("Hi, " + first, "أهلاً " + first)),
    p("p-handle", handle),
    div("p-pills", pill(label(PROFILE.education_level) || t("Young creator", "صانع شاب"), "y"),
      PROFILE.institution_name ? pill(PROFILE.institution_name, "o") : null,
      pill(PROFILE.home_area ? label(PROFILE.home_area) : t("Al Dhafra", "الظفرة"), "w")),
    PROFILE.bio_en ? p("p-bio", user(PROFILE.bio_en)) : p("p-bio", t("Add a short bio below so businesses can get to know you.", "أضف نبذة قصيرة أدناه ليتعرف عليك المشاريع.")),
    div("p-stats", stat(PROFILE.skills.length, t("skills", "مهارات")), stat(PROFILE.platforms.length, t("platforms", "منصات")), stat(PROFILE.languages.length, t("languages", "لغات"))),
    div("p-actions", el("button", { type: "button", class: "p-btn light", onclick: () => document.getElementById("about")?.scrollIntoView({ behavior: "smooth", block: "start" }) }, t("Edit profile", "تعديل الملف")),
      photo));
}

const views = {
  // ---------------------------------------------------------------- home
  async home() {
    if (ME.status !== "active") return onboarding();
    return boardView(); // the board is the home page: each flyer opens its section
  },
  async _homeOld() {
    const [apps, collabs, gigs, badges, events, items] = await Promise.all([
      Liwa.get(`${C}/applications`), Liwa.get(`${C}/collaborations`), Liwa.get(`${C}/gigs?page_size=50`), Liwa.get(`${C}/badges`),
      Liwa.get(`${C}/volunteering/events?page_size=50`), Liwa.get(`${C}/portfolio`)]);
    const todo = [];
    for (const a of apps) if (a.status === "pending" && a.initiated_by === "business")
      todo.push([t(`${bizName(a.business)} invited you to a gig`, `${bizName(a.business)} دعاك إلى مهمة`), "gigs"]);
    for (const c of collabs) { const n = nextFor(c); if (n) todo.push([n, "collabs"]); }
    if (!PROFILE.skills.length || !PROFILE.platforms.length || !(PROFILE.bio_en || PROFILE.bio_ar))
      todo.push([t("Finish your profile so businesses can find you", "أكمل ملفك لتجدك المشاريع"), "profile"]);

    const score = (g) => g.skills_needed.filter((s) => PROFILE.skills.includes(s)).length;
    const matches = gigs.items.slice().sort((a, b) => !!a.my_application_status - !!b.my_application_status || score(b) - score(a)).slice(0, 3);
    const soon = events.items.slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 4);
    const again = () => go("home");
    const list = (title, key, all, rows, none) => el("section", { class: "panel y-list" },
      div("y-head", el("h2", {}, title), el("a", { class: "y-a", href: "#" + key }, all)), ...(rows.length ? rows : [p("muted", none)]));

    // The banner: a jigsaw of the region's heritage with one piece missing, the student's own.
    const hero = heritagePuzzle({ firstName: (PROFILE.full_name || "").split(/\s+/)[0] || t("Friend", "صديقي"), profileHref: "#portfolio" });
    const activeCollabs = collabs.filter((c) => !["completed", "cancelled"].includes(c.status)).length;
    const tile = (n, text, key, accent) => el("a", { class: "stat-tile" + (accent ? " accent" : ""), href: "#" + key },
      el("b", {}, String(n).padStart(2, "0")), el("span", {}, text), el("i", {}, "→"));
    const tiles = el("div", { class: "stat-row" },
      tile(gigs.total ?? gigs.items.length, t("open gigs", "مهام متاحة"), "gigs", true),
      tile(activeCollabs, t("active collaborations", "تعاونات جارية"), "collabs"),
      tile(soon.length, t("upcoming events", "فعاليات قادمة"), "volunteering"),
      tile(badges.length, t("badges earned", "أوسمة"), "heritage"));

    return el("div", { class: "y-home-wrap" }, hero, tiles, div("y-home y-home-solo", stack(
      todo.length ? el("section", { class: "panel y-next-up", "aria-label": t("Your next steps", "خطواتك التالية") }, el("ul", { class: "y-todo" }, todo.slice(0, 3).map(([text, key]) => el("li", {}, el("a", { href: "#" + key }, user(text), el("span", { class: "y-arrow", "aria-hidden": "true" }, "→")))))) : null,
      list(t("Paid gigs", "مهام مدفوعة"), "gigs", t("See all", "عرض الكل"), matches.map((g) => div("y-item y-row", g.business.logo_url ? logo(g.business.logo_url, bizName(g.business)) : el("img", { class: "y-avatar", src: gigPic(g), alt: "" }),
        div("y-grow", el("h3", {}, user(pick(g, "title"))), p("muted", user(bizName(g.business)), " · ", aed(g.fee_aed))),
        g.my_application_status ? status(g.my_application_status) : button(t("Apply", "تقديم"), () => applyDialog(g, again)))),
        t("No new gigs right now. Check back soon.", "لا توجد مهام جديدة الآن. عد قريباً.")),
      list(t("Upcoming events", "الفعاليات القادمة"), "volunteering", t("See all", "عرض الكل"), soon.map((e) => div("y-item y-row", el("img", { class: "y-evthumb", src: evPic(e), alt: "", loading: "lazy" }), dateBox(e.starts_at),
        div("y-grow", el("h3", {}, user(pick(e, "title"))), p("muted", label(e.area), " · ", label(e.type), " · ", t(`${num(e.duration_minutes / 60)} hours`, `${num(e.duration_minutes / 60)} ساعات`))),
        e.my_signup_status ? status(e.my_signup_status) : button(t("Apply", "تقديم"), () => eventDialog(e, again)))),
        t("No events right now. Check back soon.", "لا توجد فعاليات الآن. عد قريباً.")))));
  },

  // ---------------------------------------------------------------- gig board, invitations, applications
  async gigs() {
    const apps = await Liwa.get(`${C}/applications`);
    const invites = apps.filter((a) => a.status === "pending" && a.initiated_by === "business");
    const others = apps.filter((a) => !invites.includes(a));
    const doAction = async (a, action, msg) => { await Liwa.patch(`${C}/applications/${a.id}`, { action }); flash(msg); go(action === "accept" ? "collabs" : "gigs"); };

    const list = rail(), more = div("y-more"), count = p("muted");
    const filter = { skills: [], platforms: [], area: "" };
    let page = 1, run = 0;
    const load = async (reset) => {
      if (reset) page = 1;
      const mine = ++run;
      const q = new URLSearchParams({ page, page_size: 12 });
      if (filter.skills.length) q.set("skills", filter.skills);
      if (filter.platforms.length) q.set("platforms", filter.platforms);
      if (filter.area) q.set("area", filter.area);
      const r = await Liwa.get(`${C}/gigs?${q}`);
      if (mine !== run) return; // a newer filter won
      if (reset) list.replaceChildren();
      list.append(...r.items.map((g) => gigCard(g, () => go("gigs"))));
      count.textContent = r.total ? t(`${r.total} open`, `المتاح: ${r.total}`) : t("No open gigs match. Try fewer filters.", "لا توجد مهام مطابقة. جرّب تقليل الفلاتر.");
      more.replaceChildren(...(page * 12 < r.total ? [button(t("Show more", "عرض المزيد"), () => { page += 1; return load(false); }, "secondary")] : []));
    };
    const toggles = (key, values) => values.map((v) => {
      const input = el("input", { type: "checkbox", onchange: safe(async () => {
        filter[key] = input.checked ? [...filter[key], v] : filter[key].filter((x) => x !== v); await load(true); }) });
      return el("label", { class: "y-chip" }, input, el("span", {}, label(v)));
    });
    const area = el("select", { "aria-label": t("Area", "المنطقة"), onchange: safe(async () => { filter.area = area.value; await load(true); }) },
      el("option", { value: "" }, t("All of Al Dhafra", "كل الظفرة")), AREAS.map((a) => el("option", { value: a }, label(a))));
    await load(true);

    return stack(
      invites.length ? panel(t("You're invited", "دعوات لك"), ...invites.map((a) => div("y-item y-row",
        logo(a.business.logo_url, bizName(a.business)),
        div("y-grow", el("h3", {}, user(pick(a, "gig_title"))),
          p("muted", user(bizName(a.business)), " · ", aed(a.fee_aed), Number(a.commission_percent) ? t(` + ${num(a.commission_percent)}% commission`, ` + عمولة ${num(a.commission_percent)}%`) : ""),
          a.message ? p("y-quote", user(a.message)) : null),
        div("y-actions",
          button(t("Accept", "قبول"), () => doAction(a, "accept", t("You're in! Arrange your story session next.", "تم القبول! رتّب جلسة القصة الآن."))),
          button(t("Decline", "رفض"), () => doAction(a, "decline", t("Declined", "تم الرفض")), "secondary"))))) : null,
      bare(t("Open gigs", "المهام المتاحة"),
        el("details", {}, el("summary", {}, t("Filter", "تصفية")), div("y-filter", div("y-chips", toggles("skills", SKILLS)), div("y-chips", toggles("platforms", PLATFORMS)), area)),
        count, list, more),
      panel(t("Your applications", "طلباتك"), others.length ? div("", others.map((a) => div("y-item y-row",
        div("y-grow", el("h3", {}, user(pick(a, "gig_title"))),
          p("muted", user(bizName(a.business)), " · ", aed(a.fee_aed), " · ", day(a.created_at), a.initiated_by === "business" ? t(" · invited", " · دعوة") : "")),
        status(a.status),
        a.status === "pending" ? button(t("Withdraw", "سحب"), () => doAction(a, "withdraw", t("Withdrawn", "تم السحب")), "secondary") : null)))
        : empty(t("Apply to a gig above and it will show up here.", "قدّم على مهمة أعلاه وستظهر هنا."))),
      el("details", { class: "panel y-details" }, el("summary", {}, t("How a gig works", "كيف تعمل المهمة")), howItWorks()));
  },

  // ---------------------------------------------------------------- collaborations
  async collabs() {
    const list = await Liwa.get(`${C}/collaborations`);
    if (!list.length) return stack(panel("", empty(t("You haven't been chosen for a gig yet. Apply to a few to get started.", "لم يتم اختيارك لمهمة بعد. قدّم على بعض المهام للبدء."),
      el("a", { class: "y-cta", href: "#gigs" }, t("Find a gig", "ابحث عن مهمة")))), panel(t("How a gig works", "كيف تعمل المهمة"), howItWorks()));
    return stack(...list.map(collabPanel));
  },

  // ---------------------------------------------------------------- creator codes
  async codes() {
    const codes = await Liwa.get(`${C}/codes`);
    const fact = (v, text) => div("y-fact", el("strong", {}, v), el("span", {}, text));
    const cards = codes.map((c) => {
      const name = bizName(c.business);
      const caption = t(`Order from ${name} with my code ${c.code}: ${c.share_link}`, `اطلب من ${name} باستخدام كودي ${c.code}: ${c.share_link}`);
      return panel("",
        div("y-row", logo(c.business.logo_url, name), div("y-grow", el("h3", {}, user(name)),
          p("muted", t(`You earn ${num(c.commission_percent)}% of each confirmed order`, `تكسب ${num(c.commission_percent)}% من كل طلب مؤكد`))), c.is_active ? null : tag(t("Inactive", "غير نشط"), "dim")),
        div("y-code", el("code", { dir: "ltr" }, c.code), el("small", { dir: "ltr" }, c.share_link)),
        div("y-actions", button(t("Copy link", "نسخ الرابط"), () => copy(c.share_link)), button(t("Copy code", "نسخ الكود"), () => copy(c.code), "secondary"),
          button(t("Copy a caption", "نسخ نص جاهز"), () => copy(caption), "secondary"), ext(`/b/${c.business.id}`, t("See the storefront", "عرض المتجر"), "y-a")),
        div("y-facts", fact(num(c.visits), t("link visits", "زيارات الرابط")), fact(num(c.confirmed_orders), t("confirmed orders", "طلبات مؤكدة")),
          fact(aed(c.commission_owed_aed), t("commission owed", "عمولة مستحقة")), fact(aed(c.commission_paid_aed), t("commission paid", "عمولة مدفوعة"))));
    });
    return stack(...cards,
      codes.length ? null : panel("", empty(t("You get a code for each business you work with, as soon as you're chosen for a gig.", "تحصل على كود لكل مشروع تعمل معه فور اختيارك لمهمة."))),
      panel(t("How your code earns", "كيف يكسب الكود"), el("ol", { class: "y-steps" }, [
        [t("Someone opens your link", "يفتح شخص رابطك"), t("We log the visit and open the shop with your code attached.", "يسجل راوي الزيارة ويفتح المتجر مع الكود الخاص بك.")],
        [t("They order", "يطلب"), t("The WhatsApp message and the order record both carry your code.", "تحمل رسالة واتساب وسجل الطلب الكود الخاص بك.")],
        [t("The business confirms", "يؤكد المشروع"), t("The order is credited to you and the commission appears in your earnings.", "يُحسب الطلب لك وتظهر العمولة في أرباحك.")],
      ].map(([a, b], i) => el("li", {}, el("i", { "aria-hidden": "true" }, String(i + 1)), el("div", {}, el("strong", {}, a), p("muted", b)))))));
  },

  // ---------------------------------------------------------------- earnings
  async earnings() {
    const body = el("tbody"), more = div("y-more"), none = p("muted");
    const filter = { status: "", type: "" };
    let page = 1, run = 0, summary;
    const load = async (reset) => {
      if (reset) page = 1;
      const mine = ++run;
      const q = new URLSearchParams({ page, page_size: 20 });
      for (const k in filter) if (filter[k]) q.set(k, filter[k]);
      const r = await Liwa.get(`${C}/earnings?${q}`);
      if (mine !== run) return;
      summary = r.summary;
      if (reset) body.replaceChildren();
      body.append(...r.items.map((e) => el("tr", {},
        el("td", {}, user(pick(e, "business_name")), el("small", {}, label(e.type), e.order_reference ? ` · ${e.order_reference}` : "", pick(e, "gig_title") ? " · " + pick(e, "gig_title") : "")),
        el("td", {}, e.paid_at ? t(`Paid ${day(e.paid_at)}`, `دُفع ${day(e.paid_at)}`) : day(e.created_at)),
        el("td", {}, status(e.status)), el("td", { class: "y-num" }, aed(e.amount_aed)))));
      none.textContent = r.total ? "" : t("Nothing here yet. Fees are recorded when a business approves your work.", "لا شيء هنا بعد. تُسجل الأجور عند موافقة المشروع على عملك.");
      more.replaceChildren(...(page * 20 < r.total ? [button(t("Show more", "عرض المزيد"), () => { page += 1; return load(false); }, "secondary")] : []));
    };
    const choose = (key, name, values) => {
      const s = el("select", { "aria-label": name, onchange: safe(async () => { filter[key] = s.value; await load(true); }) },
        el("option", { value: "" }, name), values.map((v) => el("option", { value: v }, label(v))));
      return s;
    };
    await load(true);
    const groups = new Map();
    for (const r of summary.by_collaboration) {
      const k = pick(r, "gig_title") || t("Orders from your codes", "طلبات من أكوادك");
      const g = groups.get(k) || { gig_fee: 0, commission: 0 };
      g[r.type] += Number(r.owed_aed) + Number(r.paid_aed); groups.set(k, g);
    }
    return stack(
      div("y-stats two", div("y-stat", el("strong", {}, aed(summary.paid_aed)), el("span", {}, t("paid to you", "مدفوع لك"))),
        div("y-stat", el("strong", {}, aed(summary.owed_aed)), el("span", {}, t("still owed", "لا يزال مستحقاً")))),
      groups.size ? panel(t("By gig", "حسب المهمة"), div("y-scroll", el("table", {},
        el("thead", {}, el("tr", {}, [t("Gig", "المهمة"), t("Fee", "الأجر"), t("Commission", "العمولة")].map((x, i) => el("th", { class: i ? "y-num" : "" }, x)))),
        el("tbody", {}, [...groups].map(([k, g]) => el("tr", {}, el("td", {}, user(k)), el("td", { class: "y-num" }, aed(g.gig_fee)), el("td", { class: "y-num" }, aed(g.commission)))))))) : null,
      panel(t("Every payment", "كل الدفعات"),
        div("y-filter line", choose("status", t("Any status", "كل الحالات"), ["owed", "paid"]), choose("type", t("Fees and commission", "الأجور والعمولات"), ["gig_fee", "commission"])),
        none, div("y-scroll", el("table", {}, el("thead", {}, el("tr", {}, [t("From", "من"), t("Date", "التاريخ"), t("Status", "الحالة"), t("Amount", "المبلغ")].map((x, i) => el("th", { class: i === 3 ? "y-num" : "" }, x)))), body)), more),
      p("muted", t("All payments are recorded here. Never accept cash arrangements outside the platform; report it if someone asks.", "تُسجل جميع الدفعات على راوي. لا تقبل أي ترتيبات نقدية خارجه، وأبلغ إذا طلب أحد ذلك.")));
  },

  // ---------------------------------------------------------------- story sessions and badges
  async heritage() {
    const [collabs, badges, vol] = await Promise.all([Liwa.get(`${C}/collaborations`), Liwa.get(`${C}/badges`), Liwa.get(`${C}/volunteering`)]);
    const sessions = collabs.flatMap((c) => c.story_sessions.map((s) => ({ ...s, c })));
    const done = sessions.filter((s) => s.status === "completed").sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
    const next = sessions.filter((s) => s.status === "scheduled");
    const got = new Map(badges.map((b) => [b.kind, b.awarded_at]));
    const goal = { storyteller_1: [done.length, 1], storyteller_5: [done.length, 5], volunteer_10h: [vol.verified_hours, 10], volunteer_25h: [vol.verified_hours, 25] };
    return stack(
      next.length ? panel(t("Coming up", "القادمة"), ...next.map((s) => div("y-item y-row", div("y-grow", el("h3", {}, user(bizName(s.c.business))), p("muted", dayTime(s.scheduled_at), " · ", user(s.location_text))), el("a", { class: "y-a", href: "#collabs" }, t("Open", "فتح"))))) : null,
      panel(t("Badges", "الأوسمة"), div("y-badges", Object.keys(goal).map((k) => badge(k, got.get(k), goal[k]))),
        el("h3", {}, t("Heritage topics", "مواضيع التراث")), p("muted", t("Earn one for each topic you learn about in a story session.", "تحصل على وسام عن كل موضوع تتعلمه في جلسة القصة.")),
        div("y-badges", TOPICS.map((k) => badge("heritage_" + k, got.get("heritage_" + k))))),
      panel(t("Stories you've collected", "القصص التي جمعتها"), done.length ? div("", done.map((s) => el("article", { class: "y-item y-journal" },
        el("h3", {}, user(bizName(s.c.business))), p("muted", day(s.scheduled_at), " · ", user(s.location_text)),
        p("y-story", user(pick(s, "notes"))), div("y-tags", s.heritage_topics.map((k) => tag(label(k)))))))
        : empty(t("Your notes from each completed story session are kept here.", "تُحفظ هنا ملاحظاتك من كل جلسة قصة مكتملة."))));
  },

  // ---------------------------------------------------------------- volunteering and certificates
  async volunteering() {
    const [events, mine, certs] = await Promise.all([Liwa.get(`${C}/volunteering/events?page_size=50`), Liwa.get(`${C}/volunteering`), Liwa.get(`${C}/certificates`)]);
    const hours = Number(mine.verified_hours), goal = hours < 10 ? 10 : 25;
    return stack(
      panel("", div("y-hours", div("", el("strong", {}, num(hours)), el("span", {}, t("verified hours", "ساعة معتمدة"))),
        div("y-grow", meter(hours, goal), p("muted", hours >= 25 ? t("You've earned every volunteering badge.", "حصلت على كل أوسمة التطوع.") : t(`${num(goal - hours)} hours to your ${goal}-hour badge`, `باقي ${num(goal - hours)} ساعة لوسام ${goal} ساعة`))),
        hours > 0 ? button(t("Get my certificate", "احصل على شهادتي"), async () => { await Liwa.post(`${C}/certificates`); flash(t("Your certificate is ready below.", "شهادتك جاهزة في الأسفل.")); go("volunteering"); }) : null)),
      bare(t("Upcoming events", "الفعاليات القادمة"), events.items.length ? rail(events.items.map((e) => el("article", { class: "y-card y-pic" }, cardPic(evPic(e)),
        div("y-tags", tag(label(e.type)), tag(label(e.area))), el("h3", {}, user(pick(e, "title"))),
        p("muted", user(pick(e, "host_name"))), p("", user(pick(e, "description"))),
        p("muted", dayTime(e.starts_at), " · ", t(`${num(e.duration_minutes / 60)} h`, `${num(e.duration_minutes / 60)} ساعة`), " · ", user(e.location_text)),
        div("y-foot", e.my_signup_status ? status(e.my_signup_status) : button(t("Apply", "تقديم"), () => eventDialog(e, () => go("volunteering"))),
          el("span", { class: "muted" }, t(`Places left: ${e.slots_left}`, `الأماكن المتبقية: ${e.slots_left}`)), reportButton("event", e.id)))))
        : empty(t("No events need volunteers right now. Check back soon.", "لا توجد فعاليات تحتاج متطوعين الآن. عد قريباً."))),
      panel(t("Your events", "فعالياتك"), mine.items.length ? div("", mine.items.map((s) => div("y-item y-row",
        div("y-grow", el("h3", {}, user(pick(s, "event_title"))), p("muted", user(pick(s, "host_name")), " · ", day(s.starts_at), s.role_text ? " · " : "", s.role_text ? user(s.role_text) : "")),
        s.hours ? el("strong", {}, t(`${num(s.hours)} h`, `${num(s.hours)} ساعة`)) : null, status(s.status))))
        : empty(t("Sign up for an event and it will show up here.", "سجّل في فعالية وستظهر هنا."))),
      panel(t("Certificates", "الشهادات"), certs.length ? div("", certs.map((c) => div("y-item y-row",
        div("y-grow", el("h3", {}, t(`${num(c.total_hours)} hours of volunteering`, `${num(c.total_hours)} ساعة تطوع`)), p("muted", day(c.issued_at), " · ", el("code", { dir: "ltr" }, c.verification_code))),
        button(t("Download PDF", "تنزيل PDF"), () => Liwa.download(c.pdf_url, `liwa-certificate-${c.verification_code}.pdf`)),
        button(t("Copy proof link", "نسخ رابط التحقق"), () => copy(c.verify_url), "secondary"), ext(`/verify/${c.verification_code}`, t("Verify", "تحقق"), "y-a"))))
        : empty(t("Once a host verifies your hours, you can get a certificate for school, university applications or your CV.", "بعد أن يعتمد المضيف ساعاتك، يمكنك الحصول على شهادة للمدرسة أو الجامعة أو سيرتك الذاتية."))));
  },

  // ---------------------------------------------------------------- portfolio
  async portfolio() {
    const [items, badges] = await Promise.all([Liwa.get(`${C}/portfolio`), Liwa.get(`${C}/badges`)]);
    const started = items.length || PROFILE.bio_en || PROFILE.bio_ar || PROFILE.skills.length;
    const editLink = (i) => dialog(i ? t("Edit", "تعديل") : t("Add a link", "أضف رابطاً"), null, [
      { name: "title", label: t("Title", "العنوان"), required: true, max: 200, value: i?.title },
      { name: "url", label: t("Link", "الرابط"), type: "url", required: true, value: i?.url, placeholder: "https://", hint: t("Starts with https://", "يبدأ بـ https://") },
      { name: "platform", label: t("Platform", "المنصة"), type: "select", value: i?.platform || "", options: [["", t("Other", "أخرى")], ...opts(PLATFORMS)] },
    ], t("Save", "حفظ"), async (d) => {
      if (i) await Liwa.patch(`${C}/portfolio/${i.id}`, d); else await Liwa.post(`${C}/portfolio`, d);
      go("portfolio");
    });
    const editTitle = (i) => dialog(t("Edit", "تعديل"), null, [{ name: "title", label: t("Title", "العنوان"), required: true, max: 200, value: i.title }], t("Save", "حفظ"),
      async (d) => { await Liwa.patch(`${C}/portfolio/${i.id}`, d); go("portfolio"); });
    const isPicture = (i) => i.url.startsWith("/uploads/");
    const changePicture = (i) => filePicker(i.thumbnail_url ? t("Change picture", "تغيير الصورة") : t("Add a picture", "أضف صورة"), "image", async (up) => {
      await Liwa.patch(`${C}/portfolio/${i.id}`, isPicture(i) ? { url: up.url, thumbnail_url: up.url } : { thumbnail_url: up.url }); go("portfolio");
    });
    const remove = async (i) => { if (!confirm(t(`Remove "${i.title}"?`, `حذف "${i.title}"؟`))) return; await Liwa.del(`${C}/portfolio/${i.id}`); go("portfolio"); };

    if (!started) return panel("", div("y-start", el("h2", {}, t("Create your portfolio", "أنشئ معرض أعمالك")),
      p("muted", t("Say who you are, choose your skills and add some pictures. It takes about two minutes.", "عرّف بنفسك واختر مهاراتك وأضف بعض الصور. لن يستغرق سوى دقيقتين.")),
      button(t("Create portfolio", "إنشاء معرض الأعمال"), portfolioDialog)));
    return stack(
      panel("", div("y-full",
        div("", div("y-row", personPic(PROFILE.avatar_url, PROFILE.full_name, "big"), div("y-grow", el("h2", {}, user(PROFILE.full_name)), whereFrom())),
          aboutMe(),
          div("y-actions y-tools", picturePicker(t("Upload pictures", "رفع صور")), button(t("Update portfolio", "تحديث المعرض"), portfolioDialog, "secondary"), button(t("Add a link", "أضف رابطاً"), () => editLink(), "y-link"))),
        el("aside", {}, el("h3", {}, t("Badges", "الأوسمة")), medals(badges)))),
      items.length ? div("y-grid three", items.map((i) => el("article", { class: "y-card y-work" }, workPic(i, items),
        i.collaboration_id ? tag(t("Made through Liwa", "عبر راوي"), "good") : null, el("h3", {}, user(i.title)), p("muted", day(i.created_at)),
        isPicture(i) ? null : ext(i.url, t("Open post", "فتح المنشور"), "y-a"),
        el("details", { class: "y-edit" }, el("summary", {}, t("Edit", "تعديل")), div("y-foot",
          el("button", { type: "button", class: "y-link", onclick: () => (isPicture(i) ? editTitle(i) : editLink(i)) }, t("Change title", "تغيير العنوان")), changePicture(i),
          button(t("Remove", "حذف"), () => remove(i), "y-link"))))))
        : panel("", empty(t("No work here yet. Upload pictures of something you're proud of.", "لا توجد أعمال بعد. ارفع صوراً لعمل تفخر به."))));
  },

  // ---------------------------------------------------------------- internships (Amsha)
  async internships(query = "") {
    const [mine, open] = await Promise.all([Liwa.get(`${C}/internship-placements`), Liwa.get(`${C}/internships${query}`)]);
    const TRACKS = ["documenting", "marketing", "guiding", "hosting", "operations"];
    const facts = (i) => p("muted", label(i.track), " · ", label(i.area), " · ", day(i.starts_on), " – ", day(i.ends_on), " · ",
      t(`${i.hours_per_week} h a week`, `${i.hours_per_week} ساعة أسبوعياً`));
    const placement = (pl) => {
      const i = pl.internship;
      return el("section", { class: "panel y-intern" },
        div("y-row", el("img", { class: "y-evthumb", src: TRACK_PIC[i.track] || "/img/ch-farms.jpg", alt: "" }),
          div("y-grow", el("h3", {}, user(pick(i, "title"))), p("muted", user(pick(i, "business_name")), " · ", aed(i.stipend_aed), " · ", t(`supervisor ${i.supervisor_name}`, `المشرف ${i.supervisor_name}`))),
          status(pl.status)),
        facts(i),
        div("y-stats", div("y-stat", el("strong", {}, num(pl.hours_verified)), el("span", {}, t("verified hours", "ساعات معتمدة"))),
          div("y-stat", el("strong", {}, num(pl.hours_submitted)), el("span", {}, t("waiting for the business", "بانتظار المشروع")))),
        pl.status === "completed" ? div("y-code", el("code", { dir: "ltr" }, pl.verification_code),
          el("small", {}, t("Completed. Anyone can check this code at ", "مكتمل. يمكن لأي أحد التحقق من هذا الكود في "), ext(`/verify/${pl.verification_code}`, "/verify", "y-a"),
            pl.completion_note ? ` · “${pl.completion_note}”` : "")) : null,
        pl.logs.length ? div("y-scroll", el("table", {}, el("thead", {}, el("tr", {}, [t("Date", "التاريخ"), t("Hours", "الساعات"), t("What you did", "ما قمت به"), t("Status", "الحالة")].map((x) => el("th", {}, x)))),
          el("tbody", {}, pl.logs.map((lg) => el("tr", {}, el("td", {}, day(lg.work_date)), el("td", { class: "y-num" }, num(lg.hours)), el("td", {}, user(lg.summary)), el("td", {}, status(lg.status))))))) : null,
        div("y-actions",
          pl.status === "active" ? button(t("Log hours", "سجّل ساعات"), () => dialog(t("Log your hours", "سجّل ساعاتك"), t("The business verifies each entry.", "يعتمد المشروع كل إدخال."), [
            { name: "work_date", label: t("Date", "التاريخ"), type: "date", required: true },
            { name: "hours", label: t("Hours", "الساعات"), type: "number", required: true, min: 0.5 },
            { name: "summary", label: t("What did you do?", "ماذا فعلت؟"), type: "textarea", required: true, max: 1000 },
          ], t("Log", "سجّل"), async (d) => { await Liwa.post(`${C}/internship-placements/${pl.id}/logs`, { ...d, hours: Number(d.hours) }); flash(t("Logged. The business will verify it.", "تم التسجيل. سيعتمده المشروع.")); go("internships"); })) : null,
          pl.status === "applied" ? button(t("Withdraw", "سحب"), async () => { await Liwa.post(`${C}/internship-placements/${pl.id}/withdraw`); go("internships"); }, "secondary") : null));
    };
    const track = el("select", { "aria-label": t("Track", "المسار") }, el("option", { value: "" }, t("All tracks", "كل المسارات")), TRACKS.map((k) => el("option", { value: k }, label(k))));
    const area = el("select", { "aria-label": t("Area", "المنطقة") }, el("option", { value: "" }, t("All of Al Dhafra", "كل الظفرة")), AREAS.map((a) => el("option", { value: a }, label(a))));
    const q = new URLSearchParams(query.replace(/^\?/, ""));
    track.value = q.get("track") || ""; area.value = q.get("area") || "";
    const refilter = safe(async () => { const n = new URLSearchParams(Object.entries({ track: track.value, area: area.value }).filter(([, v]) => v)); show("main", await views.internships(n.toString() ? "?" + n : "")); });
    track.addEventListener("change", refilter); area.addEventListener("change", refilter);
    return stack(
      mine.length ? panel(t("Your internships", "تدريبك"), ...mine.map(placement)) : null,
      bare(t("Open internships", "فرص التدريب المتاحة"), div("y-filter line", track, area),
        open.length ? rail(open.map((i) => el("article", { class: "y-card y-pic" }, cardPic(TRACK_PIC[i.track] || "/img/ch-farms.jpg"),
          div("y-tags", tag(label(i.track)), tag(label(i.area)), i.funding_source === "committee" ? tag(t("Committee funded", "بتمويل اللجنة"), "good") : null),
          el("h3", {}, user(pick(i, "title"))), p("muted", user(pick(i, "business_name"))),
          pick(i, "description") ? p("", user(pick(i, "description"))) : null,
          p("y-pay", el("strong", {}, aed(i.stipend_aed)), t(" stipend", " مكافأة")), facts(i),
          div("y-foot", i.my_status ? status(i.my_status) : i.eligible && i.seats_left > 0 ? button(t("Apply", "تقديم"), () => dialog(pick(i, "title"),
              t(`${pick(i, "business_name")} will see your profile and portfolio.`, `سيرى ${pick(i, "business_name")} ملفك وأعمالك.`),
              [{ name: "message", label: t("Why would you like this internship? (optional)", "لماذا ترغب في هذا التدريب؟ (اختياري)"), type: "textarea", rows: 4, max: 1000 }],
              t("Apply", "تقديم"), async (d) => { await Liwa.post(`${C}/internships/${i.id}/apply`, d); flash(t("Applied", "تم التقديم")); go("internships"); }))
            : el("span", { class: "muted" }, i.seats_left > 0 ? t(`From age ${i.min_age}`, `من عمر ${i.min_age}`) : t("Full", "مكتمل")),
            el("span", { class: "muted" }, t(`Places left: ${i.seats_left}`, `الأماكن المتبقية: ${i.seats_left}`))))))
        : empty(t("No open internships match. Try another track or area.", "لا توجد فرص مطابقة. جرّب مساراً أو منطقة أخرى."))));
  },

  // ---------------------------------------------------------------- Youth Ambassadors (Amsha)
  async ambassador() {
    const { ambassador: a } = await Liwa.get(`${C}/ambassador`);
    if (!a) return stack(panel("", div("y-row", el("img", { class: "y-evthumb", src: "/img/ch-creators.jpg", alt: "" }), div("y-grow",
      p("", t("Youth Ambassadors lead the young people of their area: they welcome new creators, endorse students to businesses and mentor interns.", "يقود سفراء الشباب شباب منطقتهم: يرحبون بالمبدعين الجدد، ويزكّون الطلاب لدى المشاريع، ويرشدون المتدربين.")),
      p("muted", t("The festival committee appoints ambassadors from students who have done the most: completed gigs, recorded stories, volunteered and finished internships. Keep going and you could be next.", "تختار لجنة المهرجان السفراء من الطلاب الأكثر عطاءً: مهام مكتملة، وقصص مسجلة، وتطوع، وتدريب منجز. واصل وقد تكون التالي."))))));
    const [students, interns] = await Promise.all([Liwa.get(`${C}/ambassador/students`), Liwa.get(`${C}/ambassador/interns`)]);
    const endorse = (st) => dialog(t(`Endorse ${st.full_name}`, `زكِّ ${st.full_name}`), t("Businesses see your endorsement when they choose who to work with.", "ترى المشاريع تزكيتك عند اختيار من تعمل معه."),
      [{ name: "note", label: t(`What makes ${st.full_name} stand out?`, `ما الذي يميز ${st.full_name}؟`), type: "textarea", required: true, max: 500, value: st.my_endorsement }],
      t("Save", "حفظ"), async (d) => { await Liwa.put(`${C}/ambassador/endorsements/${st.id}`, d); flash(t("Saved", "تم الحفظ")); go("ambassador"); });
    return stack(
      el("section", { class: "panel y-amb" }, el("img", { class: "y-amb-pic", src: "/img/liwa-festival.jpg", alt: "" }),
        div("y-amb-in", tag(t("Youth Ambassador", "سفير الشباب"), "hot"), el("h2", {}, label(a.area)),
          p("", user(pick(a, "citation") || t("Appointed by the Liwa Festival committee.", "بتعيين من لجنة مهرجان ليوا."))),
          div("y-facts", div("y-fact", el("strong", {}, day(a.appointed_at)), el("span", {}, t("appointed", "تاريخ التعيين"))),
            div("y-fact", el("strong", {}, num(a.endorsements_given)), el("span", {}, t("endorsements given", "تزكيات"))),
            div("y-fact", el("strong", {}, num(interns.length)), el("span", {}, t("interns in your area", "متدربون في منطقتك")))))),
      panel(t("Interns in your area", "المتدربون في منطقتك"), p("muted", t("Check in with anyone who hasn't logged hours for over a week.", "تواصل مع من لم يسجل ساعات منذ أكثر من أسبوع.")),
        interns.length ? div("", interns.map((x) => div("y-item y-row", div("y-grow", el("h3", {}, user(x.intern_name)),
          p("muted", user(pick(x, "internship_title")), " · ", user(pick(x, "business_name")), " · ", t(`${num(x.hours_verified)} verified hours`, `${num(x.hours_verified)} ساعة معتمدة`),
            x.last_log ? t(` · last log ${day(x.last_log)}`, ` · آخر تسجيل ${day(x.last_log)}`) : "")),
          x.needs_check_in ? tag(t("Check in", "تواصل معه"), "wait") : null, status(x.status))))
          : empty(t("No interns in your area right now.", "لا يوجد متدربون في منطقتك الآن."))),
      panel(t("Students in your area", "الطلاب في منطقتك"), p("muted", t("Endorse students you can vouch for.", "زكِّ الطلاب الذين تثق بهم.")),
        students.length ? div("", students.map((st) => div("y-item y-row", personPic(st.avatar_url, st.full_name),
          div("y-grow", el("h3", {}, user(st.full_name)), p("muted", [label(st.education_level), st.institution_name].filter(Boolean).join(" · "),
              st.is_minor ? t(" · under 18", " · دون 18") : ""),
            p("muted", t(`${num(st.gigs_completed)} gigs · ${num(st.stories_recorded)} stories · ${num(st.volunteer_hours)} volunteer hours · ${num(st.internships_completed)} internships`,
              `${num(st.gigs_completed)} مهام · ${num(st.stories_recorded)} قصص · ${num(st.volunteer_hours)} ساعة تطوع · ${num(st.internships_completed)} تدريب`)),
            st.my_endorsement ? p("y-quote", user(`“${st.my_endorsement}”`)) : null),
          div("y-actions", button(st.endorsed ? t("Edit", "تعديل") : t("Endorse", "زكِّ"), () => endorse(st), st.endorsed ? "secondary" : ""),
            st.endorsed ? button(t("Remove", "إزالة"), async () => { await Liwa.del(`${C}/ambassador/endorsements/${st.id}`); go("ambassador"); }, "y-link") : null))))
          : empty(t("No other students in your area yet.", "لا يوجد طلاب آخرون في منطقتك بعد."))));
  },

  // ---------------------------------------------------------------- other creators
  async creators() {
    const people = await Liwa.get(`${C}/community`);
    const grid = div("y-grid");
    const paint = (skill) => {
      const list = people.filter((c) => !skill || c.skills.includes(skill));
      grid.replaceChildren(...(list.length ? list.map((c) => el("article", { class: "y-card y-person" },
        div("y-mosaic", c.portfolio.filter((i) => i.thumbnail_url).slice(0, 3).map((i) => el("img", { src: i.thumbnail_url, alt: "", loading: "lazy" }))),
        personPic(c.avatar_url, c.first_name, "big"), el("h3", {}, user(c.first_name)),
        p("muted", c.home_area ? label(c.home_area) : "", ...(c.rating_count ? [" · ", stars(c.rating_avg)] : [])),
        div("y-tags", c.skills.map((k) => tag(label(k)))),
        div("y-foot", button(t("See their work", "عرض أعماله"), () => personDialog(c), "secondary"))))
        : [empty(t("No creators with that skill yet.", "لا يوجد مبدعون بهذه المهارة بعد."))]));
    };
    const filter = el("select", { "aria-label": t("Skill", "المهارة"), onchange: () => paint(filter.value) }, el("option", { value: "" }, t("All skills", "كل المهارات")), SKILLS.map((k) => el("option", { value: k }, label(k))));
    paint("");
    const work = people.flatMap((c) => c.portfolio.filter((i) => i.thumbnail_url).map((i) => [i.thumbnail_url, `${i.title} · ${c.first_name}`, () => personDialog(c)]));
    return stack(work.length ? reel(work, "work", 5) : null, div("y-filter line", filter), grid,
      p("muted", t("To protect younger students, creators under 18 aren't shown here.", "حمايةً للطلاب الأصغر سناً، لا يظهر هنا من هم دون 18 عاماً.")));
  },

  // ---------------------------------------------------------------- profile
  async messages() {
    const threads = await Liwa.get("/api/v1/threads");
    if (!threads.length) return empty(t("When you're chosen for a gig, your chat with the business opens here.", "عند اختيارك لمهمة، تُفتح محادثتك مع المشروع هنا."));
    const pane = div("m-pane", p("muted", t("Pick a conversation.", "اختر محادثة.")));
    const talk = async (th) => {
      const log = div("m-log");
      const load = async () => {
        const r = await Liwa.get(`/api/v1/threads/${th.id}/messages?page_size=100`);
        log.replaceChildren(...(r.items.length ? r.items.slice().reverse().map((m) => div("m-msg" + (m.sender_user_id === ME.id ? " me" : ""), user(m.body),
          el("small", {}, dayTime(m.created_at), m.was_redacted ? t(" · contact details hidden", " · تم إخفاء معلومات الاتصال") : "")))
          : [empty(t("Say hello and suggest a time for your story session.", "ألقِ التحية واقترح وقتاً لجلسة القصة."))]));
        log.scrollTop = log.scrollHeight;
      };
      const box = el("textarea", { rows: 1, maxlength: 2000, required: true, dir: "auto", "aria-label": t("Message", "رسالة"), placeholder: t("Write a message", "اكتب رسالة") });
      const form = el("form", { class: "m-send" }, box, el("button", { type: "submit" }, t("Send", "إرسال")));
      box.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
      form.addEventListener("submit", safe(async (ev) => {
        ev.preventDefault();
        const text = box.value.trim();
        if (!text) return;
        await Liwa.post(`/api/v1/threads/${th.id}/messages`, { body: text });
        box.value = ""; await load();
      }));
      pane.replaceChildren(div("m-head", el("h2", {}, user(pick(th, "business_name"))), p("muted", user(pick(th, "gig_title")))), log,
        PROFILE.is_minor ? p("y-note", t("To keep you safe, phone numbers, emails and social handles are hidden.", "حفاظاً على سلامتك، تُخفى الأرقام والبريد وحسابات التواصل.")) : null, form);
      await load();
      box.focus();
    };
    const list = threads.map((th) => el("button", { type: "button", class: "m-thread", onclick: safe(() => talk(th)) }, initials(pick(th, "business_name")),
      el("span", { class: "m-who" }, el("strong", {}, user(pick(th, "business_name"))), el("small", {}, user(pick(th, "gig_title")))),
      th.last_message_at ? el("small", { class: "m-when" }, day(th.last_message_at).replace(/ \d{4}$/, "")) : null));
    const first = threads.find((th) => th.id === PENDING_THREAD) || threads[0];
    PENDING_THREAD = null;
    setTimeout(() => talk(first).catch(() => {}), 0);
    return el("div", { class: "m-wrap" }, div("m-list", list), pane);
  },

  async profile() {
    const g = await Liwa.get(`${C}/guardian`);
    const langs = [...new Set(["ar", "en", "hi", "ur", "fr", ...PROFILE.languages])];
    const pic = PROFILE.avatar_url ? el("img", { src: PROFILE.avatar_url, alt: "" }) : div("p-initial", firstName().charAt(0));
    const photo = filePicker(t("Change photo", "تغيير الصورة"), "image", async (up) => { await saveProfile({ avatar_url: up.url }); go("profile"); }, "secondary");
    const about = panel(t("About you", "عنك"), makeForm([
        { name: "full_name", label: t("Full name", "الاسم الكامل"), required: true, max: 200, value: PROFILE.full_name },
        { name: "education_level", label: t("Studying at", "الدراسة في"), type: "select", options: opts(["school", "university"]), value: PROFILE.education_level },
        { name: "institution_name", label: t("School or university", "اسم المدرسة أو الجامعة"), max: 200, value: PROFILE.institution_name },
        { name: "grade_or_year", label: t("Grade or year", "الصف أو السنة"), max: 50, value: PROFILE.grade_or_year },
        { name: "home_area", label: t("Home area", "منطقة السكن"), type: "select", options: [["", t("Choose", "اختر")], ...opts(AREAS)], value: PROFILE.home_area || "" },
        { name: "skills", label: t("What can you do?", "ما مهاراتك؟"), type: "chips", options: opts(SKILLS), value: PROFILE.skills },
        { name: "platforms", label: t("Platforms you know", "المنصات التي تجيدها"), type: "chips", options: opts(PLATFORMS), value: PROFILE.platforms },
        { name: "languages", label: t("Languages you speak", "اللغات التي تتحدثها"), type: "chips", options: langs.map((l) => [l, label(l)]), value: PROFILE.languages },
        { name: "bio_en", label: t("Short bio", "نبذة قصيرة"), type: "textarea", max: 2000, value: PROFILE.bio_en },
      ], t("Save profile", "حفظ الملف"), async (d) => { await saveProfile(d); flash(t("Profile saved", "تم حفظ الملف")); go("profile"); }));
    about.id = "about";
    return stack(
      profileHero(pic, photo),
      g.status === "approved" ? null : guardianPanel(g),
      about,
      proofPanel(),
      g.status === "approved" ? guardianPanel(g) : null,
      p("muted", t("Businesses never see your date of birth, phone, email, enrolment proof or guardian's details.", "لا ترى المشاريع تاريخ ميلادك أو هاتفك أو بريدك أو إثبات القيد أو بيانات ولي أمرك.")));
  },

};

// ------------------------------------------------------------------ pieces used by several views

// Pictures for the light editorial look (same photos as the business and organiser portals, plus the Liwa set).
const CAT_PIC = { farm: "/img/ch-farms.jpg", date_grower: "/img/liwa-dates.jpg", food: "/img/liwa-dates.jpg", crafts: "/img/ch-crafts.jpg",
  family_business: "/img/ch-stories.jpg", tour_guide: "/img/ch-desert.jpg", experience: "/img/liwa-race.jpg", other: "/img/liwa-fort.jpg" };
const EV_PIC = { tour: "/img/ch-desert.jpg", heritage_site: "/img/liwa-fort.jpg", farm_visit: "/img/ch-farms.jpg", harvest: "/img/liwa-dates.jpg",
  workshop: "/img/ch-crafts.jpg", seasonal_event: "/img/liwa-festival.jpg", other: "/img/liwa-sunset.jpg" };
const TRACK_PIC = { documenting: "/img/ch-stories.jpg", marketing: "/img/ch-crafts.jpg", guiding: "/img/ch-desert.jpg", hosting: "/img/liwa-festival.jpg", operations: "/img/ch-farms.jpg" };
const gigPic = (g) => CAT_PIC[g.business?.category] || "/img/ch-festival.jpg";
const evPic = (e) => EV_PIC[e.type] || "/img/liwa-sunset.jpg";
const cardPic = (src) => el("img", { class: "y-cardpic", src, alt: "", loading: "lazy" });
// An auto-moving strip of pictures; pauses on hover. items = [[src, caption, onclick?]]
function reel(items, cls, secs = 6) {
  const fig = ([src, cap, onclick]) => el(onclick ? "button" : "figure", { class: "y-reel-item", ...(onclick ? { type: "button", onclick } : {}) },
    el("img", { src, alt: "", loading: "lazy" }), cap ? el("span", {}, cap) : null);
  const reps = Math.max(1, Math.ceil(8 / Math.max(items.length, 1)));
  const half = () => Array.from({ length: reps }, () => items.map(fig)).flat();
  const track = el("div", { class: "loop-track" }, half(), half());
  track.style.animationDuration = `${secs * reps * items.length}s`;
  return el("div", { class: "loop y-reel " + (cls || ""), "aria-hidden": items.some((x) => x[2]) ? undefined : "true" }, track);
}

// Under-18s ask a parent or guardian for permission here.
function guardianPanel(g) {
  if (!g.consent_required) return null;
  return panel(t("Parent or guardian's permission", "موافقة ولي الأمر"),
        div("y-row", status(g.status), g.guardian_name ? el("span", { class: "muted" }, user(g.guardian_name), " · ", user(g.relationship)) : null),
        p("muted", { none: t("Because you're under 18, a parent or guardian needs to approve before you can start. We'll send them a secure link.", "لأنك دون 18، يجب أن يوافق ولي أمرك قبل استخدام راوي. سنرسل له رابطاً آمناً."),
          pending: t("We've sent them a secure link. Ask them to open it. You can send a new one if they can't find it.", "أرسلنا له رابطاً آمناً. اطلب منه فتحه، ويمكنك إرسال رابط جديد."),
          approved: t("All set. Your guardian is told about your story sessions and volunteering.", "تمت الموافقة. يتم إبلاغ ولي أمرك بجلسات القصة والتطوع."),
          declined: t("Your guardian said no. Talk to them, then send a new link if they change their mind.", "لم يوافق ولي أمرك. تحدث معه ثم أرسل رابطاً جديداً إن غيّر رأيه."),
          revoked: t("Permission was withdrawn. Send a new link to ask again.", "تم سحب الموافقة. أرسل رابطاً جديداً للطلب مجدداً.") }[g.status] || ""),
        g.status === "pending" && g.link_expires_at ? p("muted", t(`The link works until ${day(g.link_expires_at)}.`, `الرابط صالح حتى ${day(g.link_expires_at)}.`)) : null,
        g.status === "approved" ? null : makeForm([
          { name: "guardian_name", label: t("Their name", "الاسم"), required: true, max: 200, value: g.guardian_name },
          { name: "relationship", label: t("Relationship", "صلة القرابة"), required: true, max: 50, value: g.relationship, hint: t("For example: mother", "مثال: الأم") },
          { name: "guardian_phone", label: t("Phone", "الهاتف"), type: "tel", value: g.guardian_phone, hint: t("Phone or email, or both", "الهاتف أو البريد أو كلاهما") },
          { name: "guardian_email", label: t("Email", "البريد الإلكتروني"), type: "email", value: g.guardian_email },
        ], g.status === "pending" ? t("Send a new link", "إرسال رابط جديد") : t("Send the link", "إرسال الرابط"), async (d) => {
          await Liwa.post(`${C}/guardian`, d); flash(t("Link sent", "تم إرسال الرابط")); go("profile");
        }));
}

function applyDialog(g, after) {
  dialog(pick(g, "title"), t(`${bizName(g.business)} will see your profile, portfolio and ratings.`, `سيرى ${bizName(g.business)} ملفك وأعمالك وتقييماتك.`),
    [{ name: "message", label: t("Why you? (optional)", "لماذا أنت؟ (اختياري)"), type: "textarea", rows: 4, max: 1000 }], t("Apply", "تقديم"),
    async (d) => { await Liwa.post(`${C}/gigs/${g.id}/apply`, d); flash(t("Applied. Good luck!", "تم التقديم. بالتوفيق!")); after(); });
}

function eventDialog(e, after) {
  const roles = [["Helping with groups", t("Helping with groups", "مساعدة المجموعات")], ["Translating", t("Translating", "الترجمة")],
    ["Documenting the event", t("Documenting the event", "توثيق الفعالية")], ["Learning to guide", t("Learning to guide", "تعلّم الإرشاد")]];
  dialog(pick(e, "title"), [`${dayTime(e.starts_at)} · ${e.location_text}`, t("You'll help out as a volunteer. The host confirms your place, then your hours after the event.", "ستشارك كمتطوع. يؤكد المضيف مكانك، ثم ساعاتك بعد الفعالية.")],
    [{ name: "role", label: t("How would you like to help?", "كيف تود المساعدة؟"), type: "select", options: roles }], t("Apply", "تقديم"),
    async (d) => { await Liwa.post(`${C}/volunteering/events/${e.id}/signup`, { role_text: d.role }); flash(t("Applied. The host will confirm your place.", "تم التقديم. سيؤكد المضيف مكانك.")); after(); });
}

function dateBox(iso) {
  const part = (o) => new Date(iso).toLocaleDateString(locale(), { ...o, timeZone: "Asia/Dubai" });
  return div("y-date", el("strong", {}, part({ day: "numeric" })), el("span", {}, part({ month: "short" })));
}

// Pieces of a portfolio, used by the card on Home and the full portfolio page.
function whereFrom() {
  return p("muted", PROFILE.home_area ? label(PROFILE.home_area) : "", ...(PROFILE.rating_count ? [PROFILE.home_area ? " · " : "", stars(PROFILE.rating_avg)] : []));
}
function aboutMe(short) {
  const bio = pick(PROFILE, "bio");
  return div("", el("h3", {}, t("About me", "نبذة عني")), bio ? p(short ? "y-clamp" : "", user(bio)) : p("muted", t("Add a short introduction so businesses know who you are.", "أضف نبذة قصيرة لتتعرف عليك المشاريع.")),
    el("h3", {}, t("What I can do", "ما أجيده")), PROFILE.skills.length ? div("y-tags", PROFILE.skills.map((k) => tag(label(k)))) : p("muted", t("Choose your skills.", "اختر مهاراتك.")));
}
const badgeIcon = (kind) => navIcon(kind.startsWith("heritage_") ? "heritage" : kind.startsWith("volunteer") ? "volunteering" : "badges");
function medals(badges) {
  return badges.length ? div("y-medals", badges.map((b) => div("y-medal", el("i", {}, badgeIcon(b.kind)), el("span", {}, badgeName(b.kind)))))
    : p("muted", t("Finish a story session to earn your first badge.", "أكمل جلسة قصة لتحصل على وسامك الأول."));
}
function portfolioCard(items, badges) {
  const fresh = !items.length && !pick(PROFILE, "bio") && !PROFILE.skills.length;
  return el("article", { class: "y-pcard" }, div("y-cover"), div("y-pcard-in",
    personPic(PROFILE.avatar_url, PROFILE.full_name, "big"), el("h2", {}, user(PROFILE.full_name)), whereFrom(), aboutMe(true),
    el("h3", {}, t("Badges", "الأوسمة")), medals(badges.slice(0, 4)),
    el("a", { class: "y-cta", href: "#portfolio" }, fresh ? t("Create my portfolio", "إنشاء معرض أعمالي") : t("View full portfolio", "عرض المعرض كاملاً"))));
}

function gigCard(g, after) {
  const days = g.deadline ? Math.ceil((new Date(g.deadline) - Date.now()) / 864e5) : null;
  return el("article", { class: "y-card y-pic" }, cardPic(gigPic(g)),
    div("y-row", logo(g.business.logo_url, bizName(g.business)), div("y-grow", el("strong", {}, user(bizName(g.business))), p("muted", g.business.area ? label(g.business.area) : ""))),
    el("h3", {}, user(pick(g, "title"))), p("", user(pick(g, "brief"))),
    p("y-pay", el("strong", {}, aed(g.fee_aed)), Number(g.commission_percent) ? t(` + ${num(g.commission_percent)}% of orders`, ` + ${num(g.commission_percent)}% من الطلبات`) : ""),
    p("muted", g.deliverables.map(needs).join(t(", ", "، "))),
    div("y-tags", g.skills_needed.map((s) => tag(label(s), PROFILE.skills.includes(s) ? "good" : ""))),
    div("y-foot", g.my_application_status ? status(g.my_application_status) : button(t("Apply", "تقديم"), () => applyDialog(g, after)),
      days === null ? null : el("span", { class: days <= 3 ? "y-soon" : "muted" }, t(`Due ${day(g.deadline)}`, `الموعد ${day(g.deadline)}`)), reportButton("gig", g.id)));
}

function collabPanel(c) {
  const s = liveSession(c), out = [];
  if (c.status === "story_session" && !s) out.push(p("", t("Meet the owner before you make anything. Agree a time in chat, then add it here.", "التقِ صاحب المشروع قبل البدء. اتفقا على الوقت في الرسائل ثم أضفه هنا.")),
    div("y-actions", button(t("Schedule story session", "جدولة جلسة القصة"), () => scheduleDialog(c))));
  if (s) {
    const wrote = !!s.student_submitted_at;
    out.push(p("", el("strong", {}, dayTime(s.scheduled_at)), " · ", user(s.location_text), s.supervisor_name ? t(` · with ${s.supervisor_name}`, ` · بحضور ${s.supervisor_name}`) : ""),
      wrote ? p("muted", t("Notes sent. Waiting for the business to confirm you met.", "تم إرسال الملاحظات. بانتظار تأكيد المشروع.")) : p("muted", s.business_confirmed_at ? t("The business confirmed you met. Add your notes to finish this step.", "أكد المشروع اللقاء. أضف ملاحظاتك لإكمال الخطوة.") : t("After you meet, write up what you learned.", "بعد اللقاء، اكتب ما تعلمته.")),
      div("y-actions", button(wrote ? t("Edit my notes", "تعديل ملاحظاتي") : t("Write up the story", "اكتب القصة"), () => notesDialog(s), wrote ? "secondary" : ""),
        button(t("Cancel session", "إلغاء الجلسة"), async () => { if (!confirm(t("Cancel this story session?", "إلغاء جلسة القصة؟"))) return; await Liwa.patch(`${C}/story-sessions/${s.id}`, { action: "cancel" }); go("collabs"); }, "secondary")));
  }
  if (["creating", "changes_requested", "submitted"].includes(c.status)) out.push(
    c.status === "submitted" ? p("muted", t("The business is reviewing your work.", "يراجع المشروع عملك.")) : null,
    div("y-actions", button(t("Submit your links", "أرسل روابطك"), () => linksDialog(c), c.status === "submitted" ? "secondary" : "")));
  if (c.status === "approved") out.push(c.my_rating
    ? p("", t("You rated them ", "تقييمك لهم "), stars(c.my_rating))
    : div("y-actions", button(t("Rate this business", "قيّم هذا المشروع"), () => rateDialog(c))));

  return el("section", { class: "panel" },
    div("y-row", logo(c.business?.logo_url, bizName(c.business)),
      div("y-grow", el("h2", {}, user(gigTitle(c))), p("muted", user(bizName(c.business)), c.gig ? " · " + aed(c.gig.fee_aed) : "", c.gig?.deadline && c.status !== "approved" ? t(` · due ${day(c.gig.deadline)}`, ` · الموعد ${day(c.gig.deadline)}`) : "")), status(c.status)),
    c.status === "cancelled" ? null : tracker(c), div("y-next", ...out),
    c.deliverables.length ? div("", el("h3", {}, t("Your content", "محتواك")), ...c.deliverables.map((d) => div("y-item y-row", div("y-grow", ext(d.post_url, label(d.platform), "y-a"), d.caption ? p("muted", user(d.caption)) : null, d.feedback ? p("y-quote", user(d.feedback)) : null), status(d.status)))) : null,
    el("details", {}, el("summary", {}, t("Gig details", "تفاصيل المهمة")), p("", user(pick(c.gig, "brief"))), c.gig ? p("muted", c.gig.deliverables.map(needs).join(t(", ", "، "))) : null,
      c.creator_code ? p("muted", t("Your code: ", "الكود: "), el("code", { dir: "ltr" }, c.creator_code)) : null),
    div("y-foot", c.thread_id ? el("button", { type: "button", class: "y-a y-link", onclick: () => openThread(c.thread_id) }, t("Message the business", "مراسلة المشروع")) : null,
      c.gig ? reportButton("gig", c.gig.id) : null));
}

function scheduleDialog(c) {
  const minor = PROFILE.is_minor;
  dialog(t("Schedule your story session", "جدولة جلسة القصة"),
    minor ? t("Because you're under 18, you must meet in a public place with a named adult. Your guardian will be told.", "لأنك دون 18، يجب أن يكون اللقاء في مكان عام وبحضور شخص بالغ. وسيتم إبلاغ ولي أمرك.") : null, [
      { name: "scheduled_at", label: t("When", "الموعد"), type: "datetime-local", required: true },
      { name: "location_text", label: t("Where", "المكان"), required: true, max: 500, hint: t("For example: the farm shop", "مثال: متجر المزرعة") },
      { name: "supervisor_name", label: minor ? t("Adult who will be there", "الشخص البالغ الحاضر") : t("Supervisor (optional)", "المشرف (اختياري)"), required: minor, max: 200 },
      { name: "is_public_location", label: t("This is a public place", "هذا مكان عام"), type: "checkbox" },
    ], t("Schedule", "جدولة"), async (d) => { await Liwa.post(`${C}/collaborations/${c.id}/story-session`, d); flash(t("Session scheduled", "تمت جدولة الجلسة")); go("collabs"); });
}

function notesDialog(s) {
  dialog(t("What did you learn?", "ماذا تعلمت؟"), t("Their family, their land, how they make things, what has changed.", "عائلتهم، أرضهم، طريقة عملهم، وما تغيّر. اكتب بأي لغة."), [
    { name: "notes_en", label: t("Your notes", "ملاحظاتك"), type: "textarea", rows: 4, max: 5000, value: s.notes_en },
    { name: "heritage_topics", label: t("You talked about", "تحدثتم عن"), type: "chips", options: opts(TOPICS), value: s.heritage_topics, hint: t("Each topic earns a heritage badge.", "كل موضوع يمنحك وساماً تراثياً.") },
    { name: "share_publicly", label: t("Share this story in Stories of Al Dhafra and on the business's page", "شارك هذه القصة في قصص الظفرة وعلى صفحة المشروع"), type: "checkbox", value: s.shared_publicly,
      hint: t("Only your first name is shown, and phone numbers, emails and social handles are removed. The business can hide it at any time.", "يظهر اسمك الأول فقط، وتُحذف أرقام الهواتف والبريد وحسابات التواصل. ويمكن للمشروع إخفاؤها في أي وقت.") },
  ], t("Save the story", "حفظ القصة"), async (d) => {
    if (!d.notes_en) throw new Error(t("Write something first.", "اكتب شيئاً بالعربية أو الإنجليزية أولاً."));
    await Liwa.patch(`${C}/story-sessions/${s.id}`, d); flash(t("Story saved", "تم حفظ القصة")); go("collabs");
  });
}

// One row per piece of content still expected; blank rows are skipped.
function linksDialog(c) {
  const asked = (c.gig?.deliverables || []).flatMap((d) => Array(d.count).fill(d.platform));
  const open = c.status === "changes_requested" ? c.deliverables.filter((d) => d.status === "changes_requested").map((d) => d.platform) : asked.slice(c.deliverables.length);
  const rows = (open.length ? open : [asked[0] || "instagram"]).slice(0, 20);
  dialog(t("Submit your links", "أرسل روابطك"), t("Post your content first, then paste the links. You can send some now and the rest later.", "انشر المحتوى أولاً ثم الصق الروابط. يمكنك إرسال بعضها الآن والباقي لاحقاً."),
    rows.flatMap((pl, i) => [
      { name: "platform" + i, label: t(`Post ${i + 1}: platform`, `منشور ${i + 1}: المنصة`), type: "select", options: opts(PLATFORMS), value: pl },
      { name: "url" + i, label: t("Link", "الرابط"), type: "url", placeholder: "https://", required: i === 0 },
      { name: "caption" + i, label: t("Caption (optional)", "النص (اختياري)"), max: 2200, full: true }]),
    t("Submit", "إرسال"), async (d) => {
      const items = rows.map((_, i) => ({ platform: d["platform" + i], post_url: d["url" + i], caption: d["caption" + i] })).filter((x) => x.post_url);
      await Liwa.post(`${C}/collaborations/${c.id}/deliverables`, { items }); flash(t("Sent for review", "أُرسلت للمراجعة")); go("collabs");
    });
}

function rateDialog(c) {
  dialog(t(`Rate ${bizName(c.business)}`, `قيّم ${bizName(c.business)}`), t("Your rating helps other students choose who to work with.", "تقييمك يساعد الطلاب الآخرين على الاختيار."), [
    { name: "stars", label: t("Stars", "النجوم"), type: "stars" },
    { name: "comment", label: t("Comment (optional)", "تعليق (اختياري)"), type: "textarea", max: 1000 },
  ], t("Send rating", "إرسال التقييم"), async (d) => { await Liwa.post(`${C}/collaborations/${c.id}/ratings`, d); flash(t("Thanks for rating", "شكراً لتقييمك")); go("collabs"); });
}

function badgeName(kind) {
  const topic = kind.startsWith("heritage_") && kind.slice(9);
  if (topic) return label(topic);
  return { storyteller_1: t("First story", "القصة الأولى"), storyteller_5: t("Storyteller: 5 stories", "الراوي: 5 قصص"),
    volunteer_10h: t("10 hours helping", "10 ساعات تطوع"), volunteer_25h: t("25 hours helping", "25 ساعة تطوع") }[kind] || label(kind);
}
function badge(kind, when, goal) {
  return div("y-badge" + (when ? " got" : ""), badgeIcon(kind), el("strong", {}, badgeName(kind)),
    el("small", {}, when ? day(when) : goal ? `${num(goal[0])} / ${goal[1]}` : t("Not yet", "ليس بعد")));
}

function personPic(url, name, cls) {
  return url ? el("img", { class: "y-avatar " + (cls || ""), src: url, alt: "" }) : div("y-avatar " + (cls || ""), (name || "?").charAt(0));
}

// A piece of work as a picture that opens larger; links without a picture show their platform.
function workPic(i, all) {
  if (!i.thumbnail_url) return div("y-thumb", i.platform ? label(i.platform) : t("Link", "رابط"));
  return el("button", { type: "button", class: "y-thumb-btn", "aria-label": t(`View ${i.title}`, `عرض ${i.title}`), onclick: () => lightbox(i, all.filter((x) => x.thumbnail_url)) },
    el("img", { class: "y-thumb", src: i.thumbnail_url, alt: "", loading: "lazy" }));
}

function lightbox(item, all) {
  const d = el("dialog", { class: "y-lightbox", "aria-label": t("Picture", "صورة") });
  let n = all.indexOf(item);
  const img = el("img", { alt: "" }), cap = el("p");
  const step = (by) => { n = (n + by + all.length) % all.length; img.src = all[n].thumbnail_url; img.alt = all[n].title; cap.textContent = all[n].title; };
  const b = (text, name, fn) => el("button", { type: "button", class: "y-round", "aria-label": name, onclick: fn }, text);
  d.append(img, div("y-row", all.length > 1 ? b("‹", t("Previous", "السابق"), () => step(-1)) : null, div("y-grow", cap), all.length > 1 ? b("›", t("Next", "التالي"), () => step(1)) : null, b("×", t("Close", "إغلاق"), () => d.close())));
  d.addEventListener("keydown", (e) => { const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (go && all.length > 1) step(go); });
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.addEventListener("close", () => d.remove());
  step(0); document.body.append(d); d.showModal();
}

function personDialog(c) {
  const d = el("dialog", { class: "y-dialog wide", "aria-label": c.first_name });
  d.append(div("y-row y-me", personPic(c.avatar_url, c.first_name, "big"), div("y-grow", el("h2", {}, user(c.first_name)),
    p("muted", c.home_area ? label(c.home_area) : "", ...(c.rating_count ? [" · ", stars(c.rating_avg)] : [])), pick(c, "bio") ? p("", user(pick(c, "bio"))) : null, div("y-tags", c.skills.map((k) => tag(label(k), "good")))),
    el("button", { type: "button", class: "y-round", "aria-label": t("Close", "إغلاق"), onclick: () => d.close() }, "×")),
    c.badges.length ? div("y-tags y-gap", c.badges.map((k) => tag("★ " + badgeName(k), "wait"))) : "",
    c.portfolio.length ? div("y-grid three y-gap", c.portfolio.map((i) => el("figure", { class: "y-shot" }, workPic(i, c.portfolio), el("figcaption", {}, user(i.title)))))
      : empty(t("Nothing in their portfolio yet.", "لا توجد أعمال في معرضه بعد.")));
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal();
}

// Create or update the portfolio's introduction; pictures chosen here get their titles in the next step.
function portfolioDialog() {
  const photo = el("input", { type: "file", id: "pf-photo", accept: "image/png,image/jpeg,image/webp" });
  const pics = el("input", { type: "file", id: "pf-pics", accept: "image/png,image/jpeg,image/webp", multiple: true });
  const files = div("y-form", div("y-field", el("label", { for: "pf-photo" }, t("Your photo", "صورتك")), photo), div("y-field", el("label", { for: "pf-pics" }, t("Pictures of your work", "صور أعمالك")), pics));
  dialog(t("Your portfolio", "معرض أعمالك"), [t("This is what businesses see when you apply for a gig.", "هذا ما تراه المشاريع عند تقديمك على مهمة."), files], [
    { name: "bio_en", label: t("About you", "عنك"), type: "textarea", max: 2000, value: PROFILE.bio_en },
    { name: "skills", label: t("What can you do?", "ما مهاراتك؟"), type: "chips", options: opts(SKILLS), value: PROFILE.skills },
  ], t("Save portfolio", "حفظ المعرض"), async (d) => {
    const chosen = [...pics.files];
    checkPictures([...photo.files, ...chosen]);
    if (photo.files[0]) d.avatar_url = (await Liwa.upload("image", photo.files[0])).url;
    await saveProfile(d);
    flash(t("Portfolio saved", "تم حفظ المعرض"));
    go("portfolio");
    if (chosen.length) picturesDialog(chosen);
  });
}

function checkPictures(files) {
  if (files.some((x) => x.size > 5 * 1024 * 1024)) throw new Error(t("Each picture must be under 5 MB.", "يجب ألا تتجاوز كل صورة 5 ميغابايت."));
  if (files.some((x) => !["image/png", "image/jpeg", "image/webp"].includes(x.type))) throw new Error(t("Pictures must be JPG, PNG or WebP.", "يجب أن تكون الصور بصيغة JPG أو PNG أو WebP."));
}

function picturePicker(text) {
  const input = el("input", { type: "file", class: "hidden", multiple: true, accept: "image/png,image/jpeg,image/webp" });
  input.addEventListener("change", safe(async () => {
    const files = [...input.files]; input.value = "";
    checkPictures(files);
    if (files.length) picturesDialog(files);
  }));
  return el("span", {}, button(text, () => input.click()), input);
}

// Previews the chosen pictures and asks for a title for each. If one fails, the saved ones aren't sent twice.
function picturesDialog(files) {
  const urls = files.map((x) => URL.createObjectURL(x)), saved = new Set();
  const preview = div("y-previews", urls.map((u, i) => el("figure", {}, el("img", { src: u, alt: "" }), el("figcaption", {}, String(i + 1)))));
  dialog(t("Add your pictures", "أضف صورك"), [preview], files.map((x, i) => ({ name: "t" + i, full: true, required: true, max: 200,
    label: files.length > 1 ? t(`Title for picture ${i + 1}`, `عنوان الصورة ${i + 1}`) : t("Title", "العنوان"), value: x.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ") })),
  t("Add to portfolio", "إضافة إلى المعرض"), async (d) => {
    for (let i = 0; i < files.length; i++) {
      if (saved.has(i)) continue;
      const up = await Liwa.upload("image", files[i]);
      await Liwa.post(`${C}/portfolio`, { title: d["t" + i], url: up.url, thumbnail_url: up.url });
      saved.add(i);
    }
    urls.forEach((u) => URL.revokeObjectURL(u));
    flash(t("Pictures added", "تمت إضافة الصور")); go("portfolio");
  });
}

// A button that picks a file, uploads it, then runs done(upload).
function filePicker(text, kind, done, cls) {
  const input = el("input", { type: "file", class: "hidden", accept: "image/png,image/jpeg,image/webp" + (kind === "private_doc" ? ",application/pdf" : "") });
  const b = button(text, () => input.click(), cls || "y-link");
  input.addEventListener("change", safe(async () => {
    if (!input.files[0]) return;
    if (input.files[0].size > 5 * 1024 * 1024) throw new Error(t("That file is over 5 MB. Choose a smaller one.", "الملف أكبر من 5 ميغابايت. اختر ملفاً أصغر."));
    b.disabled = true;
    try { await done(await Liwa.upload(kind, input.files[0])); } finally { b.disabled = false; input.value = ""; }
  }));
  return el("span", {}, b, input);
}

function proofPanel() {
  const have = PROFILE.proof_of_enrolment_url;
  return panel(t("Proof that you study here", "إثبات الدراسة"),
    p("muted", have ? t("Uploaded. Only you and the organisers can see it.", "تم الرفع. لا يراه سواك والمنظمون.") : t("A student card or enrolment letter (photo or PDF, up to 5 MB). Only you and the organisers can see it.", "بطاقة طالب أو شهادة قيد (صورة أو PDF حتى 5 ميغابايت). لا يراها سواك والمنظمون.")),
    div("y-actions", filePicker(have ? t("Replace file", "استبدال الملف") : t("Upload proof", "رفع الإثبات"), "private_doc", async (up) => { await saveProfile({ proof_of_enrolment_url: up.url }); flash(t("Uploaded", "تم الرفع")); go(CURRENT); }, have ? "secondary" : " "),
      have ? button(t("Download", "تنزيل"), () => Liwa.download(have, "proof-of-enrolment"), "secondary") : null));
}

// PUT replaces the whole profile, so start from what's saved and apply the changes.
async function saveProfile(changes) {
  const body = {};
  for (const k of ["full_name", "education_level", "institution_name", "grade_or_year", "home_area", "bio_en", "bio_ar", "skills", "platforms", "languages", "avatar_url", "proof_of_enrolment_url"])
    body[k] = k in changes ? changes[k] : PROFILE[k];
  PROFILE = await Liwa.put(`${C}/profile`, body);
  paintChrome();
}

// Home for accounts that aren't approved yet.
async function onboarding() {
  const g = await Liwa.get(`${C}/guardian`);
  const steps = [
    [t("Tell us about yourself", "عرّفنا بنفسك"), t("Skills, platforms, languages and a short bio.", "المهارات والمنصات واللغات ونبذة قصيرة."), PROFILE.skills.length > 0 && !!(PROFILE.bio_en || PROFILE.bio_ar), "profile"],
    [t("Upload proof that you study here", "ارفع إثبات دراستك"), t("A student card or enrolment letter.", "بطاقة طالب أو شهادة قيد."), !!PROFILE.proof_of_enrolment_url, "profile"],
    ...(g.consent_required ? [[t("Get your guardian's permission", "احصل على موافقة ولي أمرك"), t("We send them a secure link.", "نرسل له رابطاً آمناً."), g.status === "approved", "profile"]] : []),
    [t("Wait for approval", "انتظر الموافقة"), t("The organisers check every account. You'll get an update here.", "يراجع المنظمون كل حساب. ستصلك النتيجة هنا."), false, "home"],
  ];
  return stack(panel(t("Getting started", "البداية"), el("ol", { class: "y-steps" }, steps.map(([a, b, ok, key], i) =>
    el("li", { class: ok ? "done" : "" }, el("i", {}, ok ? "✓" : String(i + 1)), el("div", {}, el("a", { href: "#" + key }, el("strong", {}, a)), p("muted", b)))))),
    panel(t("How a gig works", "كيف تعمل المهمة"), howItWorks()));
}

function banner() {
  if (ME.status === "active") return [];
  const rejected = ME.status === "rejected";
  return [div("card", el("strong", {}, rejected ? t("Your account wasn't approved", "لم تتم الموافقة على حسابك") : t("Your account is waiting for approval", "حسابك بانتظار الموافقة")),
    ME.status_note ? p("", user(ME.status_note)) : null,
    rejected ? button(t("Send it again", "إعادة الإرسال"), async () => { await Liwa.post("/api/v1/me/resubmit"); location.reload(); }) : null)];
}

// Notification -> [text, section to open]
function notice(n) {
  const d = n.payload || {}, title = d.gig_title ? `: ${d.gig_title}` : "";
  return {
    "account.approved": [t("Your account is approved. Welcome!", "تمت الموافقة على حسابك. أهلاً بك في راوي!"), "gigs"],
    "account.rejected": [t("Your account wasn't approved. See the note on your home page.", "لم تتم الموافقة على حسابك. راجع الملاحظة في الرئيسية."), "home"],
    "account.reactivated": [t("Your account is active again", "تم تفعيل حسابك مجدداً"), "home"],
    "gig.invited": [t("You're invited to a gig", "تمت دعوتك إلى مهمة") + title, "gigs"],
    "gig.cancelled": [t("A gig was cancelled", "تم إلغاء مهمة") + title, "gigs"],
    "application.rejected": [d.reason === "gig_filled" ? t("A gig you applied for was filled", "تم شغل مهمة قدّمت عليها") : t("A business chose someone else this time", "اختار المشروع شخصاً آخر هذه المرة"), "gigs"],
    "collaboration.started": [t(`You got the gig! Your code is ${d.code}`, `حصلت على المهمة! الكود الخاص بك ${d.code}`), "collabs"],
    "collaboration.approved": [t(`Your work was approved. Fee: AED ${money(d.fee_aed)}`, `تمت الموافقة على عملك. الأجر: ${money(d.fee_aed)} درهم`), "collabs"],
    "story_session.confirmed": [t("The business confirmed your story session", "أكد المشروع جلسة القصة"), "collabs"],
    "story_session.cancelled": [t("A story session was cancelled", "تم إلغاء جلسة قصة"), "collabs"],
    "deliverable.changes_requested": [t("The business asked for changes to your content", "طلب المشروع تعديلات على محتواك"), "collabs"],
    "earning.commission": [t(`You earned AED ${money(d.amount_aed)} commission`, `كسبت عمولة ${money(d.amount_aed)} درهم`), "earnings"],
    "earning.paid": [t(`You've been paid AED ${money(d.amount_aed)}`, `تم دفع ${money(d.amount_aed)} درهم لك`), "earnings"],
    "badge.awarded": [t(`New badge: ${badgeName(d.kind || "")}`, `وسام جديد: ${badgeName(d.kind || "")}`), "heritage"],
    "rating.received": [t(`A business rated you ${d.stars} out of 5`, `قيّمك مشروع ${d.stars} من 5`), "profile"],
    "message.new": [t("New message", "رسالة جديدة"), "messages"],
    "volunteer.approved": [t("You're confirmed as a volunteer", "تم تأكيدك كمتطوع"), "volunteering"],
    "volunteer.rejected": [t("The host couldn't take you as a volunteer this time", "لم يتمكن المضيف من قبولك هذه المرة"), "volunteering"],
    "event.cancelled": [t("An event you were volunteering at was cancelled", "تم إلغاء فعالية كنت ستتطوع فيها") + (d.event_title ? `: ${d.event_title}` : ""), "volunteering"],
    "volunteer.attended": [t("Your volunteer hours were verified", "تم اعتماد ساعات تطوعك"), "volunteering"],
    "volunteer.no_show": [t("You were marked as missing an event", "سُجل غيابك عن فعالية"), "volunteering"],
    "consent.approved": [t("Your guardian gave permission", "وافق ولي أمرك"), "profile"],
    "consent.declined": [t("Your guardian didn't give permission", "لم يوافق ولي أمرك"), "profile"],
    "consent.revoked": [t("Your guardian's permission was withdrawn", "تم سحب موافقة ولي أمرك"), "profile"],
  }[n.template_key] || [n.template_key.replace(/[._]/g, " "), "home"];
}

// ------------------------------------------------------------------ navigation
let CURRENT = "home", turn = 0;

function paintChrome() {
  document.getElementById("sheet-back").textContent = "← " + t("Back to the board", "العودة إلى اللوحة");
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
  paintTopbar();
  const items = navItems().map(([key, name, group]) => el("button", { type: "button", class: "nav-item", "data-keys": group.join(" "),
    onclick: () => (location.hash === "#" + key ? go(key) : (location.hash = key)) }, navIcon(key === "gigs" ? "explore" : key), el("span", {}, name)));
  const out = el("button", { type: "button", class: "nav-item logout", onclick: () => Liwa.logout() }, navIcon("logout"), el("span", {}, t("Log out", "تسجيل الخروج")));
  document.getElementById("nav").replaceChildren(div("dock-items", items, out));
  document.getElementById("banner").replaceChildren(...banner());
  markNav();
}

function markNav() {
  for (const b of document.querySelectorAll(".nav-item[data-keys]")) {
    const on = b.dataset.keys.split(" ").includes(CURRENT);
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
  const group = navItems().map((n) => n[2]).find((g) => g.includes(CURRENT)) || [], tabs = document.getElementById("tabs");
  tabs.hidden = group.length < 2;
  tabs.replaceChildren(...group.map((k) => el("a", { href: "#" + k, "aria-current": k === CURRENT ? "page" : undefined }, SECTIONS[k]()[0])));
  const sheetTabs = document.getElementById("sheet-tabs");
  sheetTabs.hidden = group.length < 2;
  sheetTabs.replaceChildren(...group.map((k) => el("a", { href: "#" + k, "aria-current": k === CURRENT ? "page" : undefined }, SECTIONS[k]()[0])));
  document.body.dataset.section = CURRENT;
  const [, title, sub] = SECTIONS[CURRENT]();
  document.getElementById("section-title").textContent = title;
  document.getElementById("section-sub").textContent = sub;
}

// The sections open as a sheet over the board: it unfolds from the flyer that was pressed, and folds back onto it.
let sheetKey = null;
const flyerBox = (key) => document.querySelector(`.board-hot[href="#${key}"]`)?.getBoundingClientRect() || null;
const clipOf = (r) => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 6px)`;
// The pose of the page when it sits exactly over the flyer that was pressed.
const pose = (f, b) => `translate(${(f.left + f.width / 2) - (b.left + b.width / 2)}px, ${(f.top + f.height / 2) - (b.top + b.height / 2)}px) scale(${f.width / b.width}, ${f.height / b.height}) perspective(1800px) rotateY(-72deg)`;
const LAID = "perspective(1800px) rotateY(0deg)";
const sheetHead = (key) => {
  const [, title, sub] = SECTIONS[key]();
  // a scrolling tape band, a giant outlined word behind the title, then the title
  const tape = el("div", { class: "tape", "aria-hidden": "true" }, el("div", { class: "tape-track" },
    ...Array.from({ length: 8 }, () => [el("span", {}, title), el("i", {}, "✦")]).flat()));
  return div("page-head", el("span", { class: "big-word", "aria-hidden": "true" }, title), tape, el("h1", {}, title), p("y-sub", sub));
};
const calmMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Clears the page's and the backdrop's animations, so each opening starts from a clean page.
function clearPage(sheet) {
  for (const n of [sheet, sheet.querySelector(".book"), sheet.querySelector(".sheet-scrim")]) n?.getAnimations().forEach((a) => a.cancel());
}
function openSheet(key, node) {
  const sheet = document.getElementById("sheet"), wasOpen = !sheet.hidden;
  sheetKey = key;
  sheet.dataset.key = key; // each page has its own accent colour (board.css)
  show("sheet-main", sheetHead(key), node);
  if (wasOpen) return;
  clearPage(sheet);
  sheet.hidden = false;
  if (!calmMotion()) {
    const book = sheet.querySelector(".book"), scrim = sheet.querySelector(".sheet-scrim");
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
    const box = flyerBox(key);
    if (box) book.animate([{ transform: pose(box, book.getBoundingClientRect()), opacity: 0.9 }, { transform: LAID, opacity: 1 }],
      { duration: 940, easing: "cubic-bezier(.7,0,.15,1)" });
  }
  document.getElementById("sheet-back").focus({ preventScroll: true });
}
async function closeSheet() {
  const sheet = document.getElementById("sheet");
  if (sheet.hidden) return;
  const key = sheetKey;
  sheetKey = null;
  const box = key ? flyerBox(key) : null;
  if (box && !calmMotion()) {
    const book = sheet.querySelector(".book"), scrim = sheet.querySelector(".sheet-scrim");
    const back = pose(box, book.getBoundingClientRect());
    await Promise.all([
      scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: "ease-in", fill: "forwards" }).finished,
      book.animate([{ transform: LAID, opacity: 1 }, { transform: back, opacity: 0.9 }],
        { duration: 640, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" }).finished]);
  }
  clearPage(sheet);
  sheet.hidden = true;
}

async function go(key) {
  const mine = ++turn;
  CURRENT = key;
  if (key === "home") { if (location.hash) history.replaceState(null, "", location.pathname); }
  else if (location.hash !== "#" + key) history.replaceState(null, "", "#" + key);
  markNav();
  try {
    if (!document.querySelector(".board")) show("main", await views.home()); // the board is always underneath
    if (key === "home") { await closeSheet(); return; }
    const node = await views[key]();            // the content is ready before the page starts to open
    if (mine === turn) openSheet(key, node);
  } catch (e) {
    if (mine === turn) openSheet(key, panel("", empty(errorText(e), button(t("Try again", "حاول مجدداً"), () => go(key), "secondary"))));
  }
}
document.getElementById("sheet-back").addEventListener("click", () => go("home"));
// pressing outside the page (the dimmed board) goes back to the board, exactly as it was
document.getElementById("sheet").addEventListener("click", (e) => { if (!e.target.closest(".book")) go("home"); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sheetKey) go("home"); });

const fromHash = () => { const k = location.hash.slice(1); return canOpen(k) ? k : "home"; };

(async () => {
  ME = await Liwa.boot("student");
  if (!ME) return;
  PROFILE = await Liwa.get(`${C}/profile`);
  CURRENT = fromHash();
  window.addEventListener("hashchange", () => go(fromHash()));
  setupTopbar(); paintChrome();
  go(CURRENT);
  Bell.count().catch(() => {});
  setInterval(() => { if (!document.hidden && byId("bell-list").hidden) Bell.count().catch(() => {}); }, 60000);
})();
