// Young creators portal: language, labels, and small UI building blocks. Views are in creator.js.
// Note: the site's CSP blocks inline styles, so anything dynamic is set through el.style in script.
"use strict";

// ------------------------------------------------------------------ language
const LANG = "en"; // English only
const t = (en, ar) => (LANG === "ar" ? ar : en);
// Picks name_ar / name_en (and so on), falling back to whichever language exists.
const pick = (obj, base) => (obj ? (LANG === "ar" ? obj[base + "_ar"] || obj[base + "_en"] : obj[base + "_en"] || obj[base + "_ar"]) || "" : "");

const LABELS = {
  video: ["Video", "فيديو"], photography: ["Photography", "تصوير"], copywriting_ar: ["Arabic copywriting", "كتابة عربية"],
  copywriting_en: ["English copywriting", "كتابة إنجليزية"], design: ["Design", "تصميم"], editing: ["Editing", "مونتاج"],
  voiceover: ["Voiceover", "تعليق صوتي"],
  instagram: ["Instagram", "إنستغرام"], tiktok: ["TikTok", "تيك توك"], snapchat: ["Snapchat", "سناب شات"], youtube: ["YouTube", "يوتيوب"], x: ["X", "إكس"],
  liwa: ["Liwa", "ليوا"], madinat_zayed: ["Madinat Zayed", "مدينة زايد"], ghayathi: ["Ghayathi", "غياثي"], ruwais: ["Ruwais", "الرويس"],
  mirfa: ["Mirfa", "المرفأ"], sila: ["Sila", "السلع"], delma: ["Delma", "دلما"], other: ["Other", "أخرى"],
  farming: ["Farming", "الزراعة"], dates: ["Dates", "التمور"], water: ["Water", "المياه"], crafts: ["Crafts", "الحرف"],
  family_history: ["Family history", "تاريخ العائلة"], camels: ["Camels", "الإبل"], falconry: ["Falconry", "الصقارة"], food: ["Food", "الطعام"],
  school: ["School", "مدرسة"], university: ["University", "جامعة"],
  en: ["English", "الإنجليزية"], ar: ["Arabic", "العربية"], hi: ["Hindi", "الهندية"], ur: ["Urdu", "الأردية"], fr: ["French", "الفرنسية"],
  reel: ["reel", "ريلز"], post: ["post", "منشور"], story: ["story", "ستوري"], photo_set: ["photo set", "مجموعة صور"], article: ["article", "مقال"],
  tour: ["Tour", "جولة"], heritage_site: ["Heritage site", "موقع تراثي"], farm_visit: ["Farm visit", "زيارة مزرعة"],
  harvest: ["Harvest day", "يوم حصاد"], workshop: ["Workshop", "ورشة"], seasonal_event: ["Seasonal event", "فعالية موسمية"],
  pending: ["Waiting", "قيد الانتظار"], accepted: ["Accepted", "مقبول"], rejected: ["Not selected", "لم يتم الاختيار"],
  withdrawn: ["Withdrawn", "تم السحب"], declined: ["Declined", "مرفوض"],
  story_session: ["Story session", "جلسة القصة"], creating: ["Creating", "قيد الإنشاء"], submitted: ["In review", "قيد المراجعة"],
  changes_requested: ["Changes requested", "تعديلات مطلوبة"], approved: ["Approved", "تمت الموافقة"], cancelled: ["Cancelled", "ملغى"],
  scheduled: ["Scheduled", "مجدولة"], completed: ["Completed", "مكتملة"],
  owed: ["Owed", "مستحق"], paid: ["Paid", "مدفوع"], void: ["Void", "ملغى"], gig_fee: ["Gig fee", "أجر المهمة"], commission: ["Commission", "عمولة"],
  applied: ["Waiting for host", "بانتظار المضيف"], attended: ["Hours verified", "ساعات معتمدة"], no_show: ["Missed", "لم يحضر"],
  none: ["Not sent yet", "لم يُرسل بعد"], revoked: ["Withdrawn", "تم السحب"],
  documenting: ["Documenting", "التوثيق"], marketing: ["Marketing", "التسويق"], guiding: ["Guiding", "الإرشاد"],
  hosting: ["Hosting", "الضيافة"], operations: ["Operations", "التشغيل"],
  active: ["Interning now", "متدرب حالياً"], verified: ["Verified", "معتمد"], stipend: ["Stipend", "مكافأة تدريب"],
};
const label = (k) => (LABELS[k] ? t(...LABELS[k]) : String(k || "").replace(/_/g, " "));

const locale = () => (LANG === "ar" ? "ar-AE-u-nu-latn" : "en-GB");
const day = (iso) => new Date(iso).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });
const dayTime = (iso) => new Date(iso).toLocaleString(locale(), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dubai" });
const num = (v) => Number(v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
const money = (v) => Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: Number(v || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const aed = (v) => t(`AED ${money(v)}`, `${money(v)} درهم`);
const bizName = (b) => pick(b, "name");

// ------------------------------------------------------------------ building blocks
const div = (cls, ...c) => el("div", { class: cls }, ...c);
const p = (cls, ...c) => el("p", { class: cls }, ...c);
const stack = (...c) => div("y-stack", ...c);
const tag = (text, kind) => el("span", { class: "y-tag " + (kind || "") }, text);
const user = (text, cls) => el("span", { dir: "auto", class: cls }, text); // text written by a person, in either language
const ext = (href, text, cls) => el("a", { href, target: "_blank", rel: "noopener noreferrer", class: cls }, text);

const STATUS_KIND = { active: "good", verified: "good", accepted: "good", approved: "good", completed: "good", paid: "good", attended: "good",
  rejected: "dim", withdrawn: "dim", declined: "dim", cancelled: "dim", void: "dim", no_show: "dim", revoked: "dim",
  changes_requested: "hot", pending: "wait", applied: "wait", owed: "wait", scheduled: "wait", submitted: "wait" };
const status = (k) => tag(label(k), STATUS_KIND[k]);

function panel(title, ...body) {
  return el("section", { class: "panel" }, title ? div("panel-head", el("h2", {}, title)) : null, ...body);
}
// A section with no box around it: the cards stand on their own.
function bare(title, ...body) {
  const s = panel(title, ...body); s.classList.add("y-bare"); return s;
}
// A horizontal row of cards. Scrolling the mouse wheel down moves it sideways
// until the end, then the page carries on scrolling down.
function rail(...c) {
  const r = div("y-rail", ...c);
  r.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const max = r.scrollWidth - r.clientWidth;
    if (max <= 1) return;
    if ((e.deltaY > 0 && r.scrollLeft >= max - 1) || (e.deltaY < 0 && r.scrollLeft <= 0)) return;
    e.preventDefault();
    r.scrollLeft = Math.max(0, Math.min(max, r.scrollLeft + e.deltaY));
  }, { passive: false });
  return r;
}
function empty(text, ...extra) { return div("y-empty", p("", text), ...extra); }
function initials(name) { return div("y-avatar", (name || "?").trim().charAt(0).toUpperCase()); }
function logo(url, name) { return url ? el("img", { class: "y-avatar", src: url, alt: "" }) : initials(name); }
function stars(value) {
  const n = Math.round(Number(value));
  return el("span", { class: "y-stars", role: "img", "aria-label": t(`${n} out of 5`, `${n} من 5`) }, "★".repeat(n), el("i", {}, "★".repeat(5 - n)));
}
function meter(value, max) {
  const fill = el("i"); fill.style.width = Math.min(100, (Number(value) / max) * 100) + "%";
  return div("y-meter", fill);
}
async function copy(text) {
  await navigator.clipboard.writeText(text);
  flash(t("Copied", "تم النسخ"));
}

// ------------------------------------------------------------------ forms
// Field: { name, label, type, options: [[value, text]], value, hint, required, max, min, full }
// Types: text, textarea, select, url, email, tel, datetime-local, checkbox, chips (many), stars.
let fieldId = 0;
function fields(specs) {
  const readers = {};
  const nodes = specs.map((f) => {
    const id = "f" + (++fieldId);
    const hintId = f.hint ? id + "h" : undefined;
    const hint = f.hint ? el("small", { id: hintId }, f.hint) : null;
    if (f.type === "chips" || f.type === "stars") {
      const one = f.type === "stars";
      const opts = one ? [1, 2, 3, 4, 5].map((n) => [n, "★".repeat(n)]) : f.options;
      const boxes = opts.map(([v, text]) => {
        const input = el("input", { type: one ? "radio" : "checkbox", name: id, value: v, required: one });
        input.checked = !one && (f.value || []).includes(v);
        return [input, el("label", { class: "y-chip" }, input, el("span", {}, text))];
      });
      readers[f.name] = () => { const on = boxes.filter(([i]) => i.checked).map(([i]) => i.value); return one ? Number(on[0]) : on; };
      return el("fieldset", { class: "y-field full" }, el("legend", {}, f.label), div("y-chips", boxes.map((b) => b[1])), hint);
    }
    let input;
    if (f.type === "select") input = el("select", { id, required: f.required }, f.options.map(([v, text]) => el("option", { value: v }, text)));
    else if (f.type === "textarea") input = el("textarea", { id, rows: f.rows || 3, maxlength: f.max, required: f.required, dir: "auto", "aria-describedby": hintId });
    else input = el("input", { id, type: f.type || "text", maxlength: f.max, min: f.min, required: f.required, placeholder: f.placeholder,
      pattern: f.type === "url" ? "https://.+" : undefined, dir: ["url", "email", "tel"].includes(f.type) ? "ltr" : "auto", "aria-describedby": hintId });
    if (f.type === "checkbox") {
      input.checked = !!f.value;
      readers[f.name] = () => input.checked;
      return el("label", { class: "y-check full", for: id }, input, el("span", {}, f.label, hint));
    }
    if (f.value !== undefined && f.value !== null) input.value = f.value;
    readers[f.name] = () => (f.type === "datetime-local" ? (input.value ? new Date(input.value).toISOString() : null) : input.value.trim() || null);
    return div("y-field" + (f.full || f.type === "textarea" ? " full" : ""), el("label", { for: id }, f.label), input, hint);
  });
  return { nodes, read: () => Object.fromEntries(Object.entries(readers).map(([k, r]) => [k, r()])) };
}

function errorText(e) {
  const details = Array.isArray(e.details) ? e.details.map((d) => d.msg.replace(/^Value error, /, "")).join(" · ") : "";
  return details || e.message;
}

// A form that shows its own errors and blocks double submits.
function makeForm(specs, submitText, onSubmit, extraButton) {
  const f = fields(specs);
  const err = el("p", { class: "y-err", role: "alert" });
  const submit = el("button", { type: "submit" }, submitText);
  const form = el("form", { class: "y-form" }, ...f.nodes, err, div("y-actions full", submit, extraButton || null));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    err.textContent = ""; submit.disabled = true;
    try { await onSubmit(f.read(), form); } catch (e) { err.textContent = errorText(e); } finally { submit.disabled = false; }
  });
  return form;
}

// Opens a dialog holding a form. onSubmit throws to keep it open with the error shown.
function dialog(title, intro, specs, submitText, onSubmit) {
  const d = el("dialog", { class: "y-dialog", "aria-label": title });
  const cancel = el("button", { type: "button", class: "secondary", onclick: () => d.close() }, t("Cancel", "إلغاء"));
  const form = makeForm(specs, submitText, async (data) => { await onSubmit(data); d.close(); }, cancel);
  d.append(el("h2", {}, title), ...[].concat(intro || []).map((x) => (x instanceof Node ? x : p("muted", x))), form);
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
}

function reportButton(type, id) {
  return el("button", { type: "button", class: "y-link", onclick: () => dialog(
    t("Report a problem", "الإبلاغ عن مشكلة"),
    t("The organisers will review this. The other person isn't told who reported it.", "سيراجع المنظمون هذا البلاغ، ولن يُخبر الطرف الآخر بهويتك."),
    [{ name: "reason", label: t("What's wrong?", "ما المشكلة؟"), type: "select", options: REPORT_REASONS() },
     { name: "details", label: t("Details (optional)", "تفاصيل (اختياري)"), type: "textarea", max: 2000 }],
    t("Send report", "إرسال البلاغ"),
    async (d) => {
      await Liwa.post("/api/v1/reports", { target_type: type, target_id: id, reason: d.reason, details: d.details });
      flash(t("Reported. An organiser will review it.", "تم الإبلاغ. سيراجعه أحد المنظمين."));
    }) }, t("Report", "إبلاغ"));
}
const REPORT_REASONS = () => [
  ["Asked for private contact details", t("Asked for private contact details", "طلب معلومات اتصال خاصة")],
  ["Asked to meet somewhere unsafe", t("Asked to meet somewhere unsafe", "طلب اللقاء في مكان غير آمن")],
  ["Rude or inappropriate", t("Rude or inappropriate", "سلوك غير لائق")],
  ["Offered payment outside Liwa", t("Offered payment outside the platform", "عرض الدفع خارج راوي")],
  ["Something else", t("Something else", "شيء آخر")],
];

Object.assign(NAV_ICONS, {
  creators: NAV_ICONS.users,
  explore: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  heritage: '<path d="M4 5c3-1.5 6-1 8 1 2-2 5-2.5 8-1v14c-3-1.5-6-1-8 1-2-2-5-2.5-8-1z"/><path d="M12 6v14"/>',
});
