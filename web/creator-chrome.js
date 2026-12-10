// Things that sit around every section of the young creators portal:
// the top-right updates bell and profile menu, the chat window, and the safety footer.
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

// Opens whatever a notification is about: a section, or the chat window.
function follow(key) {
  document.dispatchEvent(new Event("liwa:close-popovers"));
  if (key === "messages") Chat.open(); else if (location.hash === "#" + key) go(key); else location.hash = key;
}

const Bell = {
  async count() {
    if (!ME) return;
    const r = await Liwa.get("/api/v1/me/notifications?unread_only=true&page_size=100");
    this.show(r.items.filter((n) => n.template_key !== "message.new").length); // messages show on the chat icon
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
}

function paintTopbar() {
  byId("brand-sub").textContent = t("Young creators", "صنّاع المحتوى الشباب");
  byId("who").textContent = PROFILE.full_name;
  byId("me").setAttribute("aria-label", t("Your account", "حسابك"));
  byId("avatar").replaceChildren(PROFILE.avatar_url ? el("img", { src: PROFILE.avatar_url, alt: "" }) : firstName().charAt(0));
  byId("me-menu").replaceChildren(
    div("y-menu-who", el("strong", {}, user(PROFILE.full_name)), el("small", { dir: "ltr" }, ME.email)),
    el("button", { type: "button", class: "y-plain", onclick: () => follow("profile") }, navIcon("profile"), t("My profile", "ملفي")),
    el("button", { type: "button", class: "y-plain", onclick: () => Liwa.logout() }, navIcon("logout"), t("Log out", "تسجيل الخروج")));
}

// ------------------------------------------------------------------ chat window
const Chat = {
  threads: [], timer: null, seenKey: () => "liwa_seen_" + ME.id,
  seen() { try { return JSON.parse(localStorage.getItem(this.seenKey())) || {}; } catch { return {}; } },
  markSeen(th) { localStorage.setItem(this.seenKey(), JSON.stringify({ ...this.seen(), [th.id]: th.last_message_at })); },
  isNew(th) { return !!th.last_message_at && this.seen()[th.id] !== th.last_message_at; },

  setup() {
    byId("chat-btn").prepend(navIcon("messages"));
    byId("chat-btn").addEventListener("click", () => (byId("chat").hidden ? this.open() : this.close()));
    byId("chat").addEventListener("keydown", (e) => { if (e.key === "Escape") this.close(); });
    setInterval(() => { if (!document.hidden && byId("chat").hidden) this.refresh().catch(() => {}); }, 30000);
  },
  paint() {
    byId("chat-btn").hidden = ME.status !== "active";
    byId("chat-btn").setAttribute("aria-label", t("Messages", "الرسائل"));
    byId("chat").setAttribute("aria-label", t("Messages", "الرسائل"));
    if (!byId("chat").hidden) this.contacts();
  },
  async refresh() {
    if (ME.status !== "active") return;
    this.threads = await Liwa.get("/api/v1/threads");
    const n = this.threads.filter((th) => this.isNew(th)).length;
    byId("chat-count").textContent = n || "";
  },
  close() {
    clearInterval(this.timer);
    byId("chat").hidden = true;
    byId("chat-btn").setAttribute("aria-expanded", "false");
    byId("chat-btn").focus();
  },
  // Shows the contact list, or goes straight to one conversation.
  async open(threadId) {
    document.dispatchEvent(new Event("liwa:close-popovers"));
    byId("chat").hidden = false;
    byId("chat-btn").setAttribute("aria-expanded", "true");
    await this.contacts();
    const th = threadId && this.threads.find((x) => x.id === threadId);
    if (th) await this.talk(th);
  },
  head(title, sub, back) {
    return div("y-chat-head",
      back ? el("button", { type: "button", class: "y-round y-back", "aria-label": t("All contacts", "كل جهات الاتصال"), onclick: () => this.contacts() }, "‹") : null,
      div("y-grow", el("h2", {}, user(title)), sub ? el("small", {}, user(sub)) : null),
      el("button", { type: "button", class: "y-round", "aria-label": t("Close", "إغلاق"), onclick: () => this.close() }, "×"));
  },
  async contacts() {
    clearInterval(this.timer);
    const box = byId("chat"), body = div("y-contacts", p("muted", t("Loading…", "جارٍ التحميل…")));
    box.replaceChildren(this.head(t("Messages", "الرسائل")), body);
    try { await this.refresh(); } catch (e) { body.replaceChildren(empty(errorText(e))); return; }
    body.replaceChildren(...(this.threads.length ? this.threads.map((th) => el("button", { type: "button", class: "y-contact", onclick: safe(() => this.talk(th)) },
      initials(pick(th, "business_name")),
      el("span", { class: "y-grow" }, el("strong", {}, user(pick(th, "business_name"))), el("small", {}, user(pick(th, "gig_title")))),
      el("span", { class: "y-when" }, th.last_message_at ? day(th.last_message_at).replace(/ \d{4}$/, "") : "", this.isNew(th) ? el("i", { class: "y-dot", role: "img", "aria-label": t("New", "جديد") }) : null)))
      : [empty(t("When you're chosen for a gig, your chat with the business opens here.", "عند اختيارك لمهمة، تُفتح محادثتك مع المشروع هنا."))]));
  },
  async talk(th) {
    clearInterval(this.timer);
    const log = div("y-log");
    let newest = "";
    const load = async () => {
      const r = await Liwa.get(`/api/v1/threads/${th.id}/messages?page_size=100`);
      const top = r.items[0]?.id || "none";
      if (top === newest || !log.isConnected) return;
      newest = top;
      if (r.items[0]) { th.last_message_at = r.items[0].created_at; this.markSeen(th); }
      byId("chat-count").textContent = this.threads.filter((x) => this.isNew(x)).length || "";
      log.replaceChildren(...(r.items.length ? r.items.slice().reverse().map((m) => {
        const me = m.sender_user_id === ME.id;
        return div("y-msg" + (me ? " me" : ""), user(m.body), el("small", {}, dayTime(m.created_at),
          m.was_redacted ? t(" · contact details hidden", " · تم إخفاء معلومات الاتصال") : "", me ? null : " · ", me ? null : reportButton("message", m.id)));
      }) : [empty(t("Say hello and suggest a time for your story session.", "ألقِ التحية واقترح وقتاً لجلسة القصة."))]));
      log.scrollTop = log.scrollHeight;
    };
    const box = el("textarea", { rows: 1, maxlength: 2000, required: true, dir: "auto", "aria-label": t("Message", "رسالة"), placeholder: t("Write a message", "اكتب رسالة") });
    const form = el("form", { class: "y-send" }, box, el("button", { type: "submit" }, t("Send", "إرسال")));
    box.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener("submit", safe(async (ev) => {
      ev.preventDefault();
      const text = box.value.trim();
      if (!text) return;
      await Liwa.post(`/api/v1/threads/${th.id}/messages`, { body: text });
      box.value = ""; await load();
    }));
    byId("chat").replaceChildren(this.head(pick(th, "business_name"), pick(th, "gig_title"), true), log,
      PROFILE.is_minor ? p("y-note", t("To keep you safe, phone numbers, emails and social handles are hidden.", "حفاظاً على سلامتك، تُخفى الأرقام والبريد وحسابات التواصل.")) : "", form);
    await load();
    box.focus();
    this.timer = setInterval(() => { if (!log.isConnected) clearInterval(this.timer); else if (!document.hidden) load().catch(() => {}); }, 8000);
  },
};

// ------------------------------------------------------------------ safety information, at the bottom of every section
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

function paintFooter() {
  const rules = [
    [t("Verified people", "أشخاص موثّقون"), t("Organisers approve every business, tour guide and student.", "يوافق المنظمون على كل مشروع ومرشد وطالب.")],
    [t("Guardian's permission", "موافقة ولي الأمر"), t("Under 18, a parent or guardian approves first and is kept informed.", "لمن هم دون 18، يوافق ولي الأمر أولاً ويبقى على اطلاع.")],
    [t("Messages stay here", "الرسائل داخل راوي"), t("Keep chats here. Under 18, phone numbers, emails and handles are hidden.", "أبقِ المحادثات هنا. لمن هم دون 18، تُخفى الأرقام والبريد والحسابات.")],
    [t("Safe meetings", "لقاءات آمنة"), t("Under 18, meet only in public or at an approved event, with a supervisor.", "لمن هم دون 18، اللقاء في مكان عام أو فعالية معتمدة وبحضور مشرف.")],
    [t("Payments on record", "دفعات مسجلة"), t("Every fee and commission is recorded. Say no to cash arrangements.", "كل أجر وعمولة مسجلة. ارفض الترتيبات النقدية.")],
    [t("Speak up", "أبلغ"), t("Report anything that feels wrong. Organisers can suspend accounts.", "أبلغ عن أي شيء مريب. يمكن للمنظمين إيقاف الحسابات.")],
  ];
  byId("safety").replaceChildren(div("y-foot-in",
    div("y-foot-top", el("h2", {}, t("Staying safe", "سلامتك على راوي")),
      ME.status === "active" ? button(t("Report a problem", "الإبلاغ عن مشكلة"), reportDialog, "secondary") : null),
    el("dl", { class: "y-rules" }, rules.map(([a, b]) => div("", el("dt", {}, a), el("dd", {}, b)))),
    el("details", { class: "y-credits" }, el("summary", {}, t("Photo credits", "مصادر الصور")),
      el("ul", {}, CREDITS.map(([title, who, lic, page]) => el("li", { dir: "ltr" }, ext(page, title), ` · ${who} · ${lic} · resized or cropped`))))));
}
