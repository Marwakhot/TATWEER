// Things that sit around every section of the young creators portal:
// the top-right updates bell and profile menu, the chat window, and the report and photo-credit dialogs.
"use strict";

// ------------------------------------------------------------------ popovers (bell + profile menu)
function popover(trigger, panelNode, onOpen) {
  const close = () => { panelNode.hidden = true; trigger.setAttribute("aria-expanded", "false"); };
  const open = () => {
    document.dispatchEvent(new Event("liwa:close-popovers"));
    panelNode.hidden = false; trigger.setAttribute("aria-expanded", "true");
    if (onOpen) onOpen();
  };
  close();
  trigger.addEventListener("click", () => (panelNode.hidden ? open() : close()));
  document.addEventListener("liwa:close-popovers", close);
  document.addEventListener("click", (e) => { if (!panelNode.contains(e.target) && !trigger.contains(e.target)) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panelNode.hidden) { close(); trigger.focus(); } });
  return { close };
}

const byId = (id) => document.getElementById(id);

// Opens whatever a notification is about: a section.
function follow(key) {
  document.dispatchEvent(new Event("liwa:close-popovers"));
  if (location.hash === "#" + key) go(key); else location.hash = key;
}

const Bell = {
  async count() {
    if (!ME) return;
    const r = await Liwa.get("/api/v1/me/notifications?unread_only=true&page_size=100");
    this.show(r.items.filter((n) => n.template_key !== "message.new").length);
  },
  show(n) {
    byId("bell-count").textContent = n > 9 ? "9+" : n || "";
    byId("bell").setAttribute("aria-label", n ? t(`Updates, ${n} new`, `التنبيهات، ${n} جديد`) : t("Updates", "التنبيهات"));
  },
  async load() {
    const list = byId("bell-list");
    list.replaceChildren(el("h2", {}, t("Updates", "التنبيهات")), p("muted", t("Loading…", "جارٍ التحميل…")));
    try {
      const r = await Liwa.get("/api/v1/me/notifications?page_size=50");
      await Liwa.post("/api/v1/me/notifications/read");
      this.show(0);
      list.lastChild.replaceWith(r.items.length ? el("ul", { class: "y-todo" }, r.items.map((n) => {
        const [text, key] = notice(n);
        return el("li", { class: n.read_at ? "" : "new" }, el("button", { type: "button", class: "y-plain", onclick: () => follow(key) }, user(text), el("small", {}, dayTime(n.created_at))));
      })) : empty(t("Invitations, approvals, payments and badges will show up here.", "ستظهر هنا الدعوات والموافقات والدفعات والأوسمة.")));
    } catch (e) { list.lastChild.textContent = errorText(e); }
  },
};

function setupTopbar() {
  byId("bell").prepend(navIcon("notifications"));
  popover(byId("bell"), byId("bell-list"), () => Bell.load());
  popover(byId("me"), byId("me-menu"));
  // the board hides the top bar and the dock, so a log out button sits in the corner
  const out = byId("board-logout");
  if (out) { out.prepend(navIcon("logout")); out.onclick = () => Liwa.logout(); }
}

function paintTopbar() {
  byId("brand-sub").textContent = t("Young creators", "صنّاع المحتوى الشباب");
  const out = byId("board-logout");
  if (out) { out.querySelector("span").textContent = t("Log out", "تسجيل الخروج"); out.title = t("Log out", "تسجيل الخروج"); }
  byId("who").textContent = PROFILE.full_name;
  byId("me").setAttribute("aria-label", t("Your account", "حسابك"));
  byId("avatar").replaceChildren(PROFILE.avatar_url ? el("img", { src: PROFILE.avatar_url, alt: "" }) : firstName().charAt(0));
  byId("me-menu").replaceChildren(
    div("y-menu-who", el("strong", {}, user(PROFILE.full_name)), el("small", { dir: "ltr" }, ME.email)),
    el("button", { type: "button", class: "y-plain", onclick: () => follow("profile") }, navIcon("profile"), t("My profile", "ملفي")),
    // the page has no footer, so reporting and the photo credits live here
    ME.status === "active" ? el("button", { type: "button", class: "y-plain", onclick: safe(reportDialog) }, navIcon("reports"), t("Report a problem", "الإبلاغ عن مشكلة")) : null,
    el("button", { type: "button", class: "y-plain", onclick: creditsDialog }, navIcon("portfolio"), t("Photo credits", "مصادر الصور")),
    el("button", { type: "button", class: "y-plain", onclick: () => Liwa.logout() }, navIcon("logout"), t("Log out", "تسجيل الخروج")));
}

// ------------------------------------------------------------------ photo credits and reporting (from the account menu)
// Photos from Wikimedia Commons; their licences ask for credit. [title, photographer, licence, page]
const CREDITS = [
  ["Liwa International Festival", "DMPenAd", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Liwa_International_Festival.jpg"],
  ["Liwa Sunsets", "Almzo7e", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Liwa_Sunsets.jpg"],
  ["Liwa dates festival 2017", "ShiluGeo1PU", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Liwa_dates_festival_2017.jpg"],
  ["Liwa Sports Club Car Sand Race in Liwa International Festival 2022", "DMPenAd", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Liwa_Sports_Club_Car_Sand_Race_in_Liwa_International_Festival_2022.jpg"],
  ["Liwa Fort", "Riaksharma", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Liwa_Fort.jpg"],
  ["Sunset sky in the Rub Al Khali desert", "Srk60", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Sunset_sky_in_the_Rub_Al_Khali_desert.jpg"],
  ["Liwa oasis camels", "Hendrik Scholz", "CC BY-SA 1.0", "https://commons.wikimedia.org/wiki/File:Liwa_oasis_camels.jpg"],
  ["A dallah of Arabic coffee", "Abdulla Al Muhairi", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:A_dallah_of_Arabic_coffee.jpg"],
  ["Small Honey Jar with Honeycomb", "Alabama Extension", "CC0", "https://commons.wikimedia.org/wiki/File:Small_Honey_Jar_with_Honeycomb.jpg"],
  ["Earthen Potter Hands", "Earthen Potter", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Earthen_Potter_Hands.jpg"],
  ["Bedouin woman weaving", "Danny-w", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Bedouin_woman_weaving.jpg"],
  ["The camel is the ship of the desert", "Srk60", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:The_camel_is_the_ship_of_the_desert.jpg"],
  ["The desert in qasr al sarab", "Kunfang98927", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:The_desert_in_qasr_al_sarab.jpg"],
];

async function reportDialog() {
  const [collabs, vol] = await Promise.all([Liwa.get(`${C}/collaborations`), Liwa.get(`${C}/volunteering`)]);
  const seen = new Set();
  const about = [...collabs.filter((c) => c.gig).map((c) => ["gig:" + c.gig.id, `${gigTitle(c)} · ${bizName(c.business)}`]),
    ...vol.items.map((s) => ["event:" + s.event_id, `${pick(s, "event_title")} · ${pick(s, "host_name")}`])].filter(([id]) => !seen.has(id) && seen.add(id));
  if (!about.length) { flash(t("You haven't joined a gig or event yet. To report a listing, use the Report link on it.", "لم تشارك في مهمة أو فعالية بعد. للإبلاغ عن إعلان، استخدم رابط الإبلاغ عليه.")); return; }
  dialog(t("Report a problem", "الإبلاغ عن مشكلة"),
    t("The organisers will review this. To report a message, use the Report link under it in chat.", "سيراجع المنظمون هذا. للإبلاغ عن رسالة، استخدم رابط الإبلاغ أسفلها."), [
      { name: "about", label: t("What's it about?", "ما الموضوع؟"), type: "select", options: about },
      { name: "reason", label: t("What's wrong?", "ما المشكلة؟"), type: "select", options: REPORT_REASONS() },
      { name: "details", label: t("Details (optional)", "تفاصيل (اختياري)"), type: "textarea", max: 2000 },
    ], t("Send report", "إرسال البلاغ"), async (d) => {
      const [target_type, target_id] = d.about.split(":");
      await Liwa.post("/api/v1/reports", { target_type, target_id, reason: d.reason, details: d.details });
      flash(t("Reported. An organiser will review it.", "تم الإبلاغ. سيراجعه أحد المنظمين."));
    });
}

// The page has no footer: the photo credits open from the account menu.
function creditsDialog() {
  document.querySelector(".y-credits-dlg")?.remove();
  const d = el("dialog", { class: "y-dialog y-credits-dlg" },
    el("h2", {}, t("Photo credits", "مصادر الصور")),
    el("ul", { class: "y-credit-list" }, CREDITS.map(([title, who, lic, page]) => el("li", { dir: "ltr" }, ext(page, title), ` · ${who} · ${lic} · resized or cropped`))),
    el("button", { type: "button", class: "secondary", onclick: () => d.close() }, t("Close", "إغلاق")));
  d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal();
}
