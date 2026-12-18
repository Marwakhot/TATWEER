"use strict";

const O = "/api/v1/organiser";
const ask = (msg, def) => { const v = prompt(msg, def ?? ""); if (v === null) throw new Error("Cancelled"); return v; };

const SECTIONS = [
  ["dash", "Dashboard"], ["approvals", "Approvals"], ["users", "Users"],
  ["internships", "Internships"], ["ambassadors", "Ambassadors"],
  ["checks", "Reports & audit"],
];
// Menu items that hold two pages, shown as tabs at the top of the page.
const GROUPS = { dash: [["dashboard", "Overview"], ["payments", "Payments"]], checks: [["reports", "Reports"], ["audit", "Audit log"]] };
const PARENT = Object.fromEntries(Object.entries(GROUPS).flatMap(([p, subs]) => subs.map(([k]) => [k, p])));

const AREAS = ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"];

// ---- small helpers for the editorial look (same as the business portal) ----
const pad = (n) => String(n).padStart(2, "0");
const words = (v) => (v ?? "").toString().replace(/_/g, " ");
const cap = (v) => words(v).replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const num = (v) => Number(v || 0);
const pct = (v) => `${Math.round(num(v) * 100)}%`;
const aed = (v) => Math.round(num(v)).toLocaleString("en-GB");
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
// Open a page from inside another one; pages inside a grouped menu item keep that item highlighted.
const goTo = (key) => {
  const p = PARENT[key];
  if (!p) return document.querySelector(`[data-key="${key}"]`)?.click();
  for (const b of document.querySelectorAll(".dock [data-key]")) {
    const on = b.dataset.key === p; b.classList.toggle("active", on);
    if (on) { document.getElementById("section-title").textContent = b.dataset.label; document.body.dataset.section = p; }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  go(key);
};
// One colour per chart, so each part of the dashboard reads on its own (checked for colour-blind separation and contrast).
const C = { red: "#e8262a", cyan: "#0090b8", ochre: "#c47a12", indigo: "#4657b0", green: "#3d8b4a", plum: "#9a4a8f" };
const fmtDay = (d) => (d ? new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—");
const fmtWhen = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const TRACK_PIC = { documenting: "/img/ch-stories.jpg", marketing: "/img/ch-crafts.jpg", guiding: "/img/ch-desert.jpg",
                    hosting: "/img/ch-festival.jpg", operations: "/img/ch-farms.jpg" };
const AREA_PIC = { liwa: "/img/liwa-fort.jpg", madinat_zayed: "/img/liwa-festival.jpg", ghayathi: "/img/rub-sunset.jpg", ruwais: "/img/liwa-night.jpg",
                   mirfa: "/img/sarab.jpg", sila: "/img/liwa-sunset.jpg", delma: "/img/liwa-race.jpg", other: "/img/camel.jpg" };

function statTile(n, label, key, accent) {
  return el(key ? "button" : "div", { type: key ? "button" : undefined, class: "stat-tile" + (accent ? " accent" : ""), onclick: key ? () => goTo(key) : undefined },
    el("b", {}, typeof n === "number" ? pad(n) : n), el("span", {}, label), key ? el("i", {}, "→") : null);
}

// Cards first; a toggle swaps to the plain table.
function viewSwitch(cards, tableNode) {
  const box = el("div", { class: "view-box" }, cards);
  const mk = (label, node) => el("button", { type: "button", class: "vs-btn", onclick: (e) => {
    for (const b of e.currentTarget.parentNode.children) b.classList.toggle("on", b === e.currentTarget);
    box.replaceChildren(node);
  } }, label);
  const cardsBtn = mk("Cards", cards); cardsBtn.classList.add("on");
  return [el("div", { class: "view-switch" }, cardsBtn, mk("Table", tableNode)), box];
}

// Horizontal bars, one colour per row (rows = [{label, value, color}]).
function hbars(rows, unit = "") {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el("ul", { class: "hbars" }, rows.map((r) => {
    const fill = el("i", {}); fill.style.width = `${(r.value / max) * 100}%`; fill.style.background = r.color;
    return el("li", {}, el("span", { class: "hb-label" }, r.label), el("span", { class: "hb-track" }, fill), el("b", {}, `${r.value}${unit}`));
  }));
}
// Donut with a legend (rows = [{label, value, color}]).
function donut(rows, centre) {
  const total = rows.reduce((t, r) => t + r.value, 0) || 1, R = 54, CIRC = 2 * Math.PI * R;
  const svg = svgEl("svg", { viewBox: "0 0 140 140", class: "donut", role: "img", "aria-label": rows.map((r) => `${r.label} ${r.value}`).join(", ") });
  svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: "rgba(20,17,14,.06)", "stroke-width": 18 }));
  let off = 0;
  for (const r of rows) {
    if (!r.value) continue;
    const len = (r.value / total) * CIRC, gap = rows.filter((x) => x.value).length > 1 ? 2 : 0;
    svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: r.color, "stroke-width": 18,
      "stroke-dasharray": `${Math.max(0, len - gap)} ${CIRC}`, "stroke-dashoffset": -off, transform: "rotate(-90 70 70)" }));
    off += len;
  }
  const t1 = svgEl("text", { x: 70, y: 70, "text-anchor": "middle", class: "donut-n" }); t1.textContent = centre[0];
  const t2 = svgEl("text", { x: 70, y: 88, "text-anchor": "middle", class: "donut-l" }); t2.textContent = centre[1];
  svg.append(t1, t2);
  return el("div", { class: "donut-wrap" }, svg, el("ul", { class: "legend" }, rows.map((r) => {
    const sw = el("i", {}); sw.style.background = r.color;
    return el("li", {}, sw, el("span", {}, r.label), el("b", {}, String(r.value)));
  })));
}

const box = (kicker, title, ...kids) => el("section", { class: "chart" }, el("div", { class: "chart-head" },
  el("div", {}, el("p", { class: "tag" }, kicker), el("h3", { class: "chart-title" }, title))), ...kids);

// ---- profile/report drawer for an ambassador or a candidate (opens over the page area) ----
async function openReport(studentId, actions) {
  const r = await Liwa.get(`${O}/students/${studentId}/report`);
  document.querySelector(".drawer")?.remove();
  const close = () => { d.classList.remove("in"); setTimeout(() => d.remove(), 400); removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", esc);
  const chips = (list) => (list && list.length ? el("div", { class: "chips" }, list.map((x) => el("span", {}, cap(x)))) : el("p", { class: "muted" }, "—"));
  const stars = num(r.rating_avg);
  const avatar = el("div", { class: "dr-avatar" }, r.avatar_url ? null : (r.full_name || "?").charAt(0));
  if (r.avatar_url) avatar.style.backgroundImage = `url("${r.avatar_url}")`;
  const role = r.ambassador && !r.ambassador.ended_at ? r.ambassador : null;
  const listOf = (title, rows, make, empty) => [el("p", { class: "dr-label" }, title),
    rows.length ? el("ul", { class: "rp-list" }, rows.map(make)) : el("p", { class: "muted" }, empty)];
  const li = (main, sub, side) => el("li", {}, el("span", {}, el("b", {}, main), sub ? el("small", {}, sub) : null), side ? el("i", {}, side) : null);
  const d = el("div", { class: "drawer" },
    el("div", { class: "drawer-scrim", onclick: close }),
    el("aside", { class: "drawer-panel rp", role: "dialog", "aria-label": `Report on ${r.full_name}` },
      el("button", { type: "button", class: "ghost round drawer-x", onclick: close, "aria-label": "Close" }, "×"),
      el("div", { class: "dr-head" }, avatar,
        el("div", {}, el("p", { class: "tag" }, `(${role ? `youth ambassador · ${cap(role.area)}` : "candidate"})`),
          el("h3", {}, r.full_name),
          el("p", { class: "dr-sub" }, [cap(r.education_level), r.institution_name, r.grade_or_year].filter(Boolean).join(" · ")))),
      el("div", { class: "rp-badges" },
        el("span", { class: role ? "on" : "" }, role ? `Ambassador since ${fmtDay(role.appointed_at)}` : "Not an ambassador"),
        el("span", {}, `Lives in ${cap(r.home_area) || "Al Dhafra"}`),
        r.is_minor ? el("span", { class: "warn" }, "Under 18") : null,
        el("span", {}, `Joined ${fmtDay(r.joined)}`),
        el("span", { class: "s-" + r.status }, `Account ${cap(r.status)}`)),
      r.is_minor ? el("p", { class: "dr-minor" }, "Under 18: story sessions must be in a public place with a supervising adult.") : null,
      role && role.citation_en ? el("blockquote", { class: "dr-endorse" }, `“${role.citation_en}”`, el("small", {}, "Why they were appointed")) : null,
      el("div", { class: "rp-facts" },
        [[r.gigs_completed, "gigs done"], [r.stories_recorded, "stories"], [Math.round(num(r.volunteer_hours)), "volunteer hours"],
         [num(r.internships_active) + num(r.internships_completed), "internships"], [role ? role.endorsements_given : r.endorsements_received.length, role ? "endorsed" : "endorsements"]]
          .map(([v, l]) => el("span", {}, el("b", {}, String(num(v))), l))),
      el("div", { class: "dr-rating" }, el("b", {}, stars.toFixed(1)),
        el("span", { class: "stars" }, "★★★★★".slice(0, Math.round(stars)), el("i", {}, "★★★★★".slice(Math.round(stars)))),
        el("small", {}, `${r.rating_count} rating${r.rating_count === 1 ? "" : "s"} from businesses`)),
      r.bio_en ? el("p", { class: "dr-bio" }, r.bio_en) : null,
      el("div", { class: "rp-two" },
        el("div", {}, el("p", { class: "dr-label" }, "Contact"),
          el("p", { class: "rp-contact" }, el("a", { href: `mailto:${r.email}` }, r.email), r.phone ? el("span", {}, r.phone) : null)),
        el("div", {}, el("p", { class: "dr-label" }, "Languages"), chips(r.languages))),
      el("p", { class: "dr-label" }, "Skills"), chips(r.skills),
      el("p", { class: "dr-label" }, "Platforms"), chips(r.platforms),
      ...listOf("Gigs completed", r.gigs, (g) => li(g.title, g.business, g.at ? fmtDay(g.at) : ""), "No gigs completed yet."),
      ...listOf("Story sessions", r.stories, (s) => li(s.business, (s.topics || []).map(words).join(", ") || "Heritage story", fmtDay(s.at)), "No story sessions yet."),
      ...listOf("Internships", r.internships, (i) => li(i.title, `${i.business} · ${cap(i.track)}`, cap(i.status)), "No internships yet."),
      ...listOf("Volunteering", r.volunteering, (v) => li(v.event, v.role || "Volunteer", `${num(v.hours)} h`), "No verified volunteering yet."),
      ...listOf("Endorsements received", r.endorsements_received, (e) => li(`“${e.note}”`, `${e.by}, ambassador for ${cap(e.area)}`, fmtDay(e.at)), "None yet."),
      ...(role ? listOf("Endorsements given", r.endorsements_given, (e) => li(e.to, `“${e.note}”`, fmtDay(e.at)), "None yet.") : []),
      actions && actions.length ? el("div", { class: "rp-actions" }, actions.map(([label, fn, cls]) =>
        button(label, async () => { await fn(); close(); }, cls))) : null));
  const fit = () => {
    const top = document.querySelector(".chrome")?.getBoundingClientRect().bottom || 0;
    const m = document.getElementById("main")?.getBoundingClientRect();
    d.style.top = `${Math.max(0, top)}px`;
    if (m) { d.style.left = `${Math.max(0, m.left)}px`; d.style.right = `${Math.max(0, document.documentElement.clientWidth - m.right)}px`; }
  };
  fit(); addEventListener("resize", fit);
  const done = d.remove.bind(d);
  d.remove = () => { removeEventListener("resize", fit); done(); };
  document.body.append(d);
  requestAnimationFrame(() => d.classList.add("in"));
}

// Which list the Approvals page opens on (the dashboard's "Waiting for you" cards set it).
let APPR_TAB = "business";
const initials = (name) => (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase();
const DZ = ["#f5c26b", "#ff8a5c", "#e8262a", "#7cc6b4", "#8f9cf5", "#c58fd8", "#e0d6c8", "#5fa8d3"];

const views = {
  async approvals(type = APPR_TAB) {
    APPR_TAB = type;
    const [biz, stu, evs] = await Promise.all(["business", "student", "event"].map((t) => Liwa.get(`${O}/approvals?type=${t}`)));
    const lists = { business: biz, student: stu, event: evs };
    const decide = (t, id) => [
      async () => { await Liwa.post(`${O}/approvals/${t}/${id}`, { decision: "approve" }); flash("Approved"); go("approvals"); },
      async () => { await Liwa.post(`${O}/approvals/${t}/${id}`, { decision: "reject", note: ask("Reason for rejection") }); flash("Rejected"); go("approvals"); }];
    const facts = (pairs) => el("dl", { class: "ap-facts" }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
    const link = (href, text) => (href ? el("a", { href, target: "_blank", rel: "noopener noreferrer" }, text || href) : null);
    const hours = (h) => {
      if (h === "by_appointment") return "By appointment";
      if (!h || typeof h !== "object") return null;
      return Object.entries(h).filter(([, v]) => v && v.length).map(([d, v]) => `${d} ${v.map((s) => `${s.open}–${s.close}`).join(", ")}`).join(" · ") || null;
    };
    // One row per item: the summary line, and a panel that drops down with everything needed to decide.
    const item = (t, r) => {
      let title, sub, pic, chips = [], body, extra = [], id, canApprove = true, why = "";
      if (t === "business") {
        id = r.user_id; title = r.name_en || r.name_ar; sub = `${cap(r.category)} · ${cap(r.area) || "area not set"}`; pic = r.logo_url || r.cover_url;
        chips = [`Signed up ${fmtDay(r.created_at)}`];
        body = [
          r.story_en ? el("p", { class: "ap-text" }, r.story_en) : el("p", { class: "ap-text muted" }, "They haven't written their story yet."),
          facts([["Name (English)", r.name_en], ["Name (Arabic)", r.name_ar], ["Category", cap(r.category)], ["Area", cap(r.area)],
                 ["Address", r.address_text], ["Map pin", r.lat && r.lng ? link(`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=14/${r.lat}/${r.lng}`, `${num(r.lat).toFixed(4)}, ${num(r.lng).toFixed(4)}`) : null],
                 ["Welcomes visitors", r.welcomes_visitors ? "Yes" : "No"], ["Opening hours", hours(r.opening_hours)],
                 ["Email", link(`mailto:${r.email}`, r.email)], ["Phone", r.phone], ["WhatsApp", r.whatsapp_number],
                 ["Instagram", link(r.instagram_url)], ["TikTok", link(r.tiktok_url)], ["Snapchat", link(r.snapchat_url)]])];
      } else if (t === "student") {
        id = r.user_id; title = r.full_name; sub = `${r.institution_name || cap(r.education_level)} · ${cap(r.home_area) || "area not set"}`; pic = r.avatar_url;
        chips = [r.is_minor ? "Under 18" : "18 or over", r.is_minor ? `Guardian consent: ${cap(r.consent_status)}` : null].filter(Boolean);
        canApprove = r.can_approve; why = "Waiting for the guardian's consent";
        body = [
          r.bio_en ? el("p", { class: "ap-text" }, r.bio_en) : el("p", { class: "ap-text muted" }, "No bio yet."),
          facts([["Studying", [cap(r.education_level), r.institution_name, r.grade_or_year].filter(Boolean).join(" · ")],
                 ["Lives in", cap(r.home_area)], ["Email", link(`mailto:${r.email}`, r.email)], ["Phone", r.phone],
                 ["Skills", (r.skills || []).map(words).join(", ")], ["Platforms", (r.platforms || []).map(words).join(", ")],
                 ["Languages", (r.languages || []).map(words).join(", ")], ["Signed up", fmtDay(r.created_at)]]),
          r.is_minor ? el("div", { class: "ap-consent" }, el("p", { class: "dr-label" }, "Guardian"),
            r.consent ? facts([["Name", r.consent.guardian_name], ["Relationship", cap(r.consent.relationship)], ["Phone", r.consent.guardian_phone],
                               ["Email", r.consent.guardian_email], ["Consent", cap(r.consent.status)], ["Asked on", fmtDay(r.consent.created_at)],
                               ["Decided on", r.consent.decided_at ? fmtDay(r.consent.decided_at) : "Not yet"]])
              : el("p", { class: "muted" }, "No guardian consent request yet.")) : null];
        if (r.proof_of_enrolment_url) extra = [button("Enrolment document", () => Liwa.download(r.proof_of_enrolment_url, "enrolment"), "secondary")];
      } else {
        id = r.id; title = r.title_en || r.title_ar; sub = `${cap(r.type)} · ${r.host_name_en || r.host_name_ar || "host"} · ${fmtWhen(r.starts_at)}`;
        chips = [num(r.base_price_aed) ? `${aed(r.base_price_aed)} AED` : "Free", `${r.capacity} places`, r.family_friendly ? "Family friendly" : null].filter(Boolean);
        body = [
          r.description_en ? el("p", { class: "ap-text" }, r.description_en) : el("p", { class: "ap-text muted" }, "No description."),
          facts([["Host", r.host_name_en || r.host_name_ar], ["Type", cap(r.type)], ["Starts", fmtWhen(r.starts_at)], ["Ends", fmtWhen(r.ends_at)],
                 ["Length", `${r.duration_minutes} minutes`], ["Where", `${r.location_text} (${cap(r.area)})`],
                 ["Map pin", link(`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=14/${r.lat}/${r.lng}`, `${num(r.lat).toFixed(4)}, ${num(r.lng).toFixed(4)}`)],
                 ["Places", r.capacity], ["Price", num(r.base_price_aed) ? `${aed(r.base_price_aed)} AED` : "Free"],
                 ["Interests", (r.interests || []).map(words).join(", ")], ["Minimum age", r.min_age ? `${r.min_age}+` : "Any age"],
                 ["Family friendly", r.family_friendly ? "Yes" : "No"], ["Gives a stamp", r.gives_stamp ? "Yes" : "No"],
                 ["Volunteer places", r.volunteer_slots], ["Members-only", r.min_tier_id ? "Yes, for a passport level" : "No"],
                 ["Accessibility", r.accessibility_notes_en]])];
      }
      const [yes, no] = decide(t, id);
      const approve = button("Approve", yes);
      if (!canApprove) { approve.disabled = true; approve.title = why; }
      const av = el("span", { class: "ap-av" }, pic ? "" : initials(title));
      if (pic) av.style.backgroundImage = `url("${pic}")`;
      return el("details", { class: "ap-item" },
        el("summary", {}, av,
          el("span", { class: "ap-head" }, el("b", {}, title), el("small", {}, sub)),
          el("span", { class: "ap-chips" }, chips.map((c) => el("i", { class: /Under 18|consent: (none|pending)/i.test(c) ? "warn" : "" }, c))),
          el("span", { class: "ap-caret", "aria-hidden": "true" }, "⌄")),
        el("div", { class: "ap-body" }, ...body,
          el("div", { class: "ap-actions" }, approve, button("Reject", no, "danger"), ...extra,
            !canApprove ? el("small", { class: "muted" }, why) : null)));
    };
    const TABS = [["business", "Businesses", "Check the business is real and in Al Dhafra before approving it."],
                  ["student", "Students", "Under-18s can only be approved once a guardian has given consent."],
                  ["event", "Events", "Events go on the public calendar once you approve them."]];
    const [, , lede] = TABS.find(([k]) => k === type);
    const rows = lists[type];
    const page = el("div", { class: "approvals ap" },
      el("div", { class: "ap-toggle", role: "tablist", "aria-label": "What to review" }, TABS.map(([k, label]) =>
        el("button", { type: "button", role: "tab", "aria-selected": String(k === type), class: "ghost" + (k === type ? " on" : ""),
                       onclick: safe(async () => render(await views.approvals(k))) },
          label, el("span", {}, String(lists[k].length))))),
      el("p", { class: "muted ap-lede" }, `${lede} Click an item to see everything about it.`),
      rows.length ? el("div", { class: "ap-list" }, rows.map((r) => item(type, r)))
        : el("p", { class: "empty-note" }, "Nothing waiting here."));
    return page;
  },

  async internships() {
    const [pending, all] = await Promise.all([Liwa.get(`${O}/internships?status=pending`), Liwa.get(`${O}/internships`)]);
    const approve = (i) => async () => {
      const f = ask("Who funds the stipend? committee, business or other", i.funding_requested);
      await Liwa.post(`${O}/internships/${i.id}/decision`, { decision: "approve", funding_source: f || null }); flash("Approved"); go("internships");
    };
    const reject = (i) => async () => { await Liwa.post(`${O}/internships/${i.id}/decision`, { decision: "reject", note: ask("Reason") }); go("internships"); };
    const card = (i) => el("article", { class: "intern-card" },
      el("div", { class: "ic-pic" }, el("img", { src: TRACK_PIC[i.track] || "/img/ch-festival.jpg", alt: "", loading: "lazy" }),
        el("span", { class: "ic-status s-" + i.status }, words(i.status))),
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(${words(i.track)} · ${words(i.area)})`),
        el("h3", {}, i.title_en || i.title_ar),
        el("p", { class: "ic-dates" }, `${i.business_name_en || i.business_name_ar} · ${fmtDay(i.starts_on)} – ${fmtDay(i.ends_on)} · ${i.hours_per_week} h a week`),
        el("div", { class: "ic-facts" },
          el("span", {}, el("b", {}, aed(i.stipend_aed)), "AED stipend"),
          el("span", {}, el("b", {}, `${i.seats_left ?? i.seats}/${i.seats}`), "places left"),
          el("span", {}, el("b", {}, words(i.funding_source || i.funding_requested) || "—"), i.funding_source ? "funded by" : "asks for")),
        el("p", { class: "muted" }, `Supervisor: ${i.supervisor_name}`),
        i.status === "pending" ? el("div", { class: "ic-actions" }, button("Approve", approve(i)), button("Reject", reject(i), "danger")) : null));
    const cols = ["title_en", "business_name_en", "track", "area", "starts_on", "ends_on", "hours_per_week", "seats", "stipend_aed", "supervisor_name"];
    const pendTable = table(pending, [...cols, "funding_requested"], (i) => [button("Approve", approve(i)), button("Reject", reject(i), "danger")]);
    const allTable = table(all, [...cols, "funding_source", "seats_left", "status"]);
    const live = all.filter((i) => i.status === "open");
    return el("div", { class: "card-page" },
      el("div", { class: "stat-row" },
        statTile(pending.length, "waiting for approval", null, pending.length > 0), statTile(live.length, "open now"),
        statTile(live.reduce((t, i) => t + num(i.seats_left), 0), "places left"),
        statTile(aed(all.filter((i) => i.funding_source === "committee").reduce((t, i) => t + num(i.stipend_aed) * num(i.seats), 0)), "AED committee stipends")),
      el("h2", {}, "Internships waiting for approval"),
      el("p", { class: "muted" }, "Approving opens the internship to students. Choose who funds the stipend: the committee (government), the business, or other. "
        + "Stipends are recorded in Payments when the business completes a placement."),
      ...(pending.length ? viewSwitch(el("div", { class: "intern-grid" }, pending.map(card)), pendTable) : [el("p", { class: "empty-note" }, "Nothing waiting for approval.")]),
      el("h2", {}, "All internships"),
      ...viewSwitch(el("div", { class: "intern-grid" }, all.map(card)), allTable));
  },

  async ambassadors(area = "") {
    const [current, candidates] = await Promise.all([Liwa.get(`${O}/ambassadors`), Liwa.get(`${O}/ambassadors/candidates${area ? "?area=" + area : ""}`)]);
    const endRole = (a) => async () => { await Liwa.post(`${O}/ambassadors/${a.id}/end`); go("ambassadors"); };
    const appoint = (c) => async () => {
      const a = ask(`Area (${AREAS.join(", ")})`, c.home_area || "liwa");
      await Liwa.post(`${O}/ambassadors`, { student_id: c.student_id, area: a, citation_en: ask("Why are they being appointed? (shown publicly)") || null });
      flash("Appointed"); go("ambassadors");
    };
    // The whole card opens the profile and report; its buttons still work on their own.
    const opens = (studentId, actions) => ({
      tabindex: "0", role: "button", "aria-label": "Open profile",
      onclick: safe(async (e) => { if (!e.target.closest("button")) await openReport(studentId, actions); }),
      onkeydown: safe(async (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); await openReport(studentId, actions); } }),
    });
    const facts = (r) => el("div", { class: "ic-facts four" },
      el("span", {}, el("b", {}, String(num(r.gigs_completed))), "gigs"),
      el("span", {}, el("b", {}, String(num(r.stories_recorded))), "stories"),
      el("span", {}, el("b", {}, String(Math.round(num(r.volunteer_hours)))), "volunteer hrs"),
      el("span", {}, el("b", {}, String(num(r.internships_completed) + num(r.internships_active))), "internships"));
    const ambActions = (a) => [["End role", endRole(a), "danger"]];
    const candActions = (c) => [["Appoint as ambassador", appoint(c)]];
    const ambCard = (a) => el("article", { class: "intern-card amb-card clickable", ...opens(a.student_id, ambActions(a)) },
      el("div", { class: "ic-pic" }, el("img", { src: AREA_PIC[a.area] || AREA_PIC.other, alt: "", loading: "lazy" }),
        el("span", { class: "ic-status s-open" }, `Ambassador · ${words(a.area)}`)),
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(appointed ${fmtDay(a.appointed_at)} · ${num(a.endorsements_given)} endorsements)`),
        el("h3", {}, a.full_name),
        a.citation_en ? el("blockquote", { class: "amb-quote" }, a.citation_en) : null,
        facts(a),
        el("div", { class: "ic-actions" }, el("span", { class: "open-hint" }, "View profile →"), button("End role", endRole(a), "danger"))));
    const candCard = (c) => el("article", { class: "intern-card cand-card clickable", ...opens(c.student_id, candActions(c)) },
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(${words(c.home_area) || "al dhafra"}${c.is_minor ? " · under 18" : ""})`),
        el("h3", {}, c.full_name),
        el("p", { class: "ic-dates" }, `Rating ${num(c.rating_avg).toFixed(1)} ★`),
        facts(c),
        el("div", { class: "ic-actions" }, el("span", { class: "open-hint" }, "View report →"), button("Appoint", appoint(c)))));
    const filter = form([["area", "Area", "select", ["", ...AREAS]]], "Filter", async (d) => render(await views.ambassadors(d.area || "")));
    if (area) filter.elements.area.value = area;
    const profileBtn = (id, actions) => button("Profile", () => openReport(id, actions), "secondary");
    return el("div", { class: "card-page" },
      el("h2", {}, `Youth Ambassadors · ${current.length}`),
      el("p", { class: "muted" }, "Ambassadors lead the young people of their area: they endorse students to businesses and mentor interns. "
        + "They appear by first name on the public Youth page. Click anyone to open their profile and report."),
      ...(current.length ? viewSwitch(el("div", { class: "intern-grid" }, current.map(ambCard)),
        table(current, ["full_name", "area", "citation_en", "appointed_at", "endorsements_given", "gigs_completed", "stories_recorded", "volunteer_hours"],
          (a) => [profileBtn(a.student_id, ambActions(a)), button("End role", endRole(a), "danger")])) : [el("p", { class: "empty-note" }, "No ambassadors yet. Appoint one from the candidates below.")]),
      el("h2", {}, "Candidates"),
      el("p", { class: "muted" }, "Active students ranked by what they've done. You decide."),
      filter,
      ...viewSwitch(el("div", { class: "intern-grid" }, candidates.map(candCard)),
        table(candidates, ["full_name", "home_area", "is_minor", "gigs_completed", "stories_recorded", "volunteer_hours", "internships_completed", "rating_avg"],
          (c) => [profileBtn(c.student_id, candActions(c)), button("Appoint", appoint(c))])));
  },

  async tiers() {
    const rows = await Liwa.get(`${O}/tiers`);
    const move = (i, dir) => async () => {
      const ids = rows.map((r) => r.id); const j = i + dir;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await Liwa.post(`${O}/tiers/reorder`, { ids }); go("users");
    };
    return el("div", {}, el("h2", {}, "Stamp levels"),
      table(rows, ["sort_order", "name_en", "min_stamps", "discount_percent", "perks_en"], (r) => {
        const i = rows.indexOf(r);
        return [button("↑", move(i, -1)), button("↓", move(i, 1)),
          button("Edit", async () => {
            await Liwa.patch(`${O}/tiers/${r.id}`, { min_stamps: Number(ask("Min stamps")), discount_percent: Number(ask("Discount %")) });
            go("users");
          }),
          button("Delete", async () => { await Liwa.del(`${O}/tiers/${r.id}`); go("users"); }, "danger")];
      }),
      el("h2", {}, "New level"),
      form([["name_en", "Name"], ["min_stamps", "Min stamps", "number"],
            ["discount_percent", "Discount %", "number"], ["perks_en", "Perks"]],
        "Create", async (d) => { await Liwa.post(`${O}/tiers`, d); go("users"); }));
  },

  async users(params = "") {
    const [page, levels] = await Promise.all([Liwa.get(`${O}/users?page_size=100${params}`), views.tiers()]);
    const filter = form([["role", "Role", "select", ["", "business", "student", "organiser"]],
                         ["status", "Status", "select", ["", "pending", "active", "suspended", "rejected"]], ["q", "Search"]],
      "Filter", async (d) => render(await views.users("&" + new URLSearchParams(d).toString())));
    const count = (k, v) => page.items.filter((u) => u[k] === v).length;
    const figures = statRow([{ value: page.total, label: "People on the platform", accent: true },
      { value: count("role", "student"), label: "Students", tone: "green" }, { value: count("role", "business"), label: "Businesses", tone: "purple" },
      { value: count("status", "pending"), label: "Waiting for approval", tone: "sky" }]);
    const charts = el("div", { class: "users-charts" },
      box("(who is on the platform)", "By role", donut([
        { label: "Students", value: count("role", "student"), color: C.green },
        { label: "Businesses", value: count("role", "business"), color: C.cyan },
        { label: "Organisers", value: count("role", "organiser"), color: C.indigo }], [String(page.items.length), "users"])),
      box("(account status)", "By status", hbars([
        { label: "Active", value: count("status", "active"), color: C.green }, { label: "Pending", value: count("status", "pending"), color: C.ochre },
        { label: "Suspended", value: count("status", "suspended"), color: C.red }, { label: "Rejected", value: count("status", "rejected"), color: C.plum }])));
    return el("div", {}, figures, charts, el("h2", { class: "bare" }, `Users (${page.total})`), filter,
      table(page.items, ["display_name", "email", "role", "status", "open_reports", "flagged", "status_note"], (r) => [
        r.status === "suspended"
          ? button("Reactivate", async () => { await Liwa.patch(`${O}/users/${r.id}`, { status: "active", reason: ask("Reason") }); go("users"); })
          : button("Suspend", async () => { await Liwa.patch(`${O}/users/${r.id}`, { status: "suspended", reason: ask("Reason") }); go("users"); }, "danger"),
      ]),
      el("h2", {}, "Create organiser"),
      form([["email", "Email", "email"], ["password", "Password (10+)", "password"], ["phone", "Phone"]], "Create",
        async (d) => { await Liwa.post(`${O}/organisers`, d); flash("Organiser created"); go("users"); }),
      el("h2", {}, "Revoke guardian consent"),
      form([["student_id", "Student profile id"], ["reason", "Reason"]], "Revoke", async (d) => {
        await Liwa.post(`${O}/students/${d.student_id}/revoke-consent`, { reason: d.reason }); flash("Consent revoked");
      }),
      ...levels.childNodes);
  },

  async reports() {
    const page = await Liwa.get(`${O}/reports?page_size=100`);
    return el("div", {}, el("h2", {}, "Reports (flagged users first)"),
      table(page.items, ["flagged", "subject_display", "subject_open_reports", "target_type", "reason", "details", "status",
                         "target_snapshot", "resolution_note"], (r) => [
        button("Reviewing", async () => { await Liwa.patch(`${O}/reports/${r.id}`, { status: "reviewing" }); go("reports"); }),
        button("Resolve", async () => { await Liwa.patch(`${O}/reports/${r.id}`, { status: "resolved", note: ask("Resolution note") }); go("reports"); }),
        button("Dismiss", async () => { await Liwa.patch(`${O}/reports/${r.id}`, { status: "dismissed", note: ask("Note") }); go("reports"); }, "secondary"),
      ]));
  },

  async payments(params = "") {
    const page = await Liwa.get(`${O}/earnings?page_size=100${params}`);
    const selected = new Set();
    const filter = form([["status", "Status", "select", ["", "owed", "paid", "void"]], ["type", "Type", "select", ["", "gig_fee", "commission", "stipend"]],
                         ["funding_source", "Funding", "select", ["", "committee", "business", "other"]], ["student_id", "Student id"]],
      "Filter", async (d) => render(await views.payments("&" + new URLSearchParams(d).toString())));
    const t = table(page.items, ["student_name", "type", "amount_aed", "status", "funding_source", "paid_at", "note", "created_at"], (r) => {
      if (r.status !== "owed") return [];
      const cb = el("input", { type: "checkbox", onchange: (e) => e.target.checked ? selected.add(r.id) : selected.delete(r.id) });
      return [cb];
    });
    return el("div", { class: "dz dz-pay" },
      el("div", { class: "dz-top" }, el("div", {}, el("p", { class: "dz-kicker" }, "Money to young people · gig fees, commission and stipends"),
        el("h2", { class: "dz-title" }, "Student payments"))),
      statRow([{ value: aed(page.totals_aed.owed), label: "Still owed (AED)", accent: true }, { value: aed(page.totals_aed.paid), label: "Paid (AED)" },
               { value: aed(page.totals_aed.void), label: "Voided (AED)" }, { value: page.items.length, label: "Payments listed" }]),
      el("div", { class: "dz-sheet green" }, el("h3", {}, "Filter"), filter),
      el("div", { class: "dz-sheet purple" }, el("h3", {}, "Every payment"), t,
        el("p", { class: "muted" }, "Tick the owed payments you have settled, then mark them paid."),
        form([["funding_source", "Funding source", "select", ["committee", "business", "other"]], ["note", "Note"]], "Mark selected as paid",
          async (d) => {
            await Liwa.post(`${O}/earnings/mark-paid`, { ids: [...selected], ...d }); flash("Marked paid"); go("payments");
          })));
  },

  async audit() {
    const page = await Liwa.get(`${O}/audit-log?page_size=100`);
    return el("div", {}, el("h2", {}, "Audit log"), table(page.items, ["at", "action", "target_type", "target_id", "actor_user_id", "data"]));
  },


  async dashboard() {
    const SECTS = ["overview", "festival", "returns", "orders", "youth", "heritage", "loop"];
    const [data, ambs, earn, biz, stu, evs] = await Promise.all([
      Promise.all(SECTS.map((s) => Liwa.get(`${O}/dashboard/${s}`))),
      Liwa.get(`${O}/ambassadors`), Liwa.get(`${O}/earnings?page_size=100`),
      ...["business", "student", "event"].map((t) => Liwa.get(`${O}/approvals?type=${t}`))]);
    const [ov, fest, , , youth] = data;
    const range = ov.starts_on ? `${fmtDay(ov.starts_on)} – ${fmtDay(ov.ends_on)}` : "";
    const waiting = biz.length + stu.length + evs.length;
    const openApprovals = (tab) => () => { APPR_TAB = tab; goTo("approvals"); };

    // the raw numbers, as tables and CSV downloads, for anyone who wants them
    const tables = el("div", { class: "dash-tables hidden" });
    data.forEach((d, i) => {
      const section = SECTS[i];
      tables.append(el("h2", {}, section, " ", button("CSV", () => Liwa.download(`${O}/dashboard/${section}?format=csv`, `${section}.csv`), "ghost")));
      tables.append(table(Object.entries(d).filter(([, v]) => v === null || typeof v !== "object").map(([k, v]) => ({ metric: words(k), value: v }))));
      for (const [k, v] of Object.entries(d)) if (Array.isArray(v) && v.length) tables.append(el("h3", {}, words(k)), table(v));
    });
    polish(tables);

    // stamps per day: the last seven days of the edition so far, the busiest highlighted
    const days = (fest.stamps_per_day || []).slice(-7);
    const best = days.reduce((m, r) => (num(r.stamps) > num(m?.stamps) ? r : m), null);
    const maxDay = Math.max(1, ...days.map((r) => num(r.stamps)));
    const totalDays = (fest.stamps_per_day || []).reduce((t, r) => t + num(r.stamps), 0);
    const bars = el("div", { class: "dz-bars" }, days.length ? days.map((r) => {
      const on = r === best, col = el("div", { class: "dz-bar" + (on ? " on" : "") });
      const fill = el("i", {}); fill.style.height = `${Math.max(8, (num(r.stamps) / maxDay) * 80)}%`;
      fill.append(el("span", {}, num(r.stamps).toLocaleString("en-GB")));
      col.style.setProperty("--h", fill.style.height);
      if (on) col.append(el("b", { class: "dz-bubble" }, `${num(r.stamps)} stamps`, el("small", {}, "busiest day")));
      col.append(fill, el("small", { class: "dz-day" }, fmtDay(r.day)));
      return col;
    }) : el("p", { class: "dz-empty" }, "No stamps collected yet."));

    // young creators by area (donut)
    const byArea = {};
    for (const r of youth.active_students_by_area_and_level || []) byArea[r.area || "other"] = (byArea[r.area || "other"] || 0) + num(r.students);
    const areas = Object.entries(byArea).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ label: words(k), value: v, color: DZ[i % DZ.length] }));
    const youthTotal = areas.reduce((t, a) => t + a.value, 0);
    const ring = (() => {
      const R = 54, CIRC = 2 * Math.PI * R, svg = svgEl("svg", { viewBox: "0 0 140 140", class: "dz-ring", role: "img",
        "aria-label": areas.map((a) => `${a.label} ${a.value}`).join(", ") || "No students yet" });
      svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: "rgba(255,255,255,.07)", "stroke-width": 16 }));
      let off = 0;
      for (const a of areas) {
        const len = (a.value / (youthTotal || 1)) * CIRC;
        svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: a.color, "stroke-width": 16, "stroke-linecap": "round",
          "stroke-dasharray": `${Math.max(0.1, len - (areas.length > 1 ? 7 : 0))} ${CIRC}`, "stroke-dashoffset": -off, transform: "rotate(-90 70 70)" }));
        off += len;
      }
      const t1 = svgEl("text", { x: 70, y: 66, "text-anchor": "middle", class: "dz-ring-l" }); t1.textContent = "Total";
      const t2 = svgEl("text", { x: 70, y: 88, "text-anchor": "middle", class: "dz-ring-n" }); t2.textContent = String(youthTotal);
      svg.append(t1, t2);
      return svg;
    })();

    // money: paid and owed to young people, and the latest payments
    const recent = [...(earn.items || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
    const owed = num(ov.youth_earnings_owed_aed), paid = num(ov.youth_earnings_paid_aed);
    const stamps = num(ov.stamps), holders = num(ov.passport_holders);
    const todayKey = new Date().toISOString().slice(0, 10);
    const today = num((fest.stamps_per_day || []).find((r) => String(r.day).slice(0, 10) === todayKey)?.stamps);

    const pill = (label, onclick, cls = "") => el("button", { type: "button", class: "ghost dz-pill " + cls, onclick }, label);
    const card = (cls, ...kids) => el("section", { class: "dz-card " + cls }, ...kids);
    const head = (title, ...right) => el("div", { class: "dz-head" }, el("h3", {}, title), right.length ? el("div", { class: "dz-head-r" }, ...right) : null);
    const dl = el("select", { class: "dz-select", "aria-label": "Section to download" }, SECTS.map((s) => el("option", { value: s }, words(s))));
    const toggle = pill("Data tables", () => {
      const on = tables.classList.toggle("hidden") === false;
      grid.classList.toggle("hidden", on); toggle.textContent = on ? "Back to the dashboard" : "Data tables";
    });

    const grid = el("div", { class: "dz-grid" },
      card("dz-hero",
        el("p", { class: "dz-label" }, "Passport stamps this edition"),
        el("p", { class: "dz-big" }, stamps.toLocaleString("en-GB"), el("sup", {}, "stamps")),
        el("p", { class: "dz-note" }, `${today ? `+${today} today · ` : ""}${holders.toLocaleString("en-GB")} passport holders · ${holders ? (stamps / holders).toFixed(1) : "0"} each`),
        el("div", { class: "dz-hero-actions" },
          pill(waiting ? `Review ${waiting} approval${waiting === 1 ? "" : "s"}` : "No approvals waiting", openApprovals(stu.length && !biz.length ? "student" : biz.length ? "business" : "event"), "dark"),
          pill("Payments", () => goTo("payments"), "light"),
          el("span", { class: "dz-orb", "aria-hidden": "true" }, "↗"))),
      card("dz-mini",
        el("p", { class: "dz-label" }, "Paid to young people"),
        el("p", { class: "dz-num" }, `+${aed(paid)}`, el("sup", {}, "AED")),
        el("p", { class: "dz-sub" }, "gig fees, commission and stipends", el("i", { class: "dz-chip good" }, "paid"))),
      card("dz-mini clickable",
        el("p", { class: "dz-label" }, "Still owed"),
        el("p", { class: "dz-num" }, aed(owed), el("sup", {}, "AED")),
        el("p", { class: "dz-sub" }, "waiting to be marked paid", el("i", { class: "dz-chip " + (owed ? "bad" : "good") }, owed ? "owed" : "all paid"))),
      card("dz-side",
        head("Waiting for you", el("span", { class: "dz-count" }, String(waiting))),
        el("div", { class: "dz-stack" }, [["event", "Events", evs.length, "for the calendar"], ["student", "Students", stu.length, "new creators"],
                                          ["business", "Businesses", biz.length, "new producers"]]
          .map(([k, label, n, sub], i) => el("button", { type: "button", class: `ghost dz-ticket t${i}`, onclick: openApprovals(k) },
            el("span", {}, label, el("small", {}, sub)), el("b", {}, String(n))))),
        head(`Ambassadors · ${ambs.length}`, pill("Manage ›", () => goTo("ambassadors"), "link")),
        el("div", { class: "dz-avatars" }, ambs.length ? ambs.slice(0, 6).map((a, i) => {
          const b = el("button", { type: "button", class: "ghost dz-face", title: `${a.full_name} · ${words(a.area)}`, onclick: safe(() => openReport(a.student_id)) }, initials(a.full_name));
          b.style.background = DZ[i % DZ.length];
          return b;
        }) : el("small", { class: "dz-empty" }, "No ambassadors yet.")),
        head("Busiest stalls"),
        el("ul", { class: "dz-rows" }, (fest.top_stalls || []).slice(0, 4).map((r) => el("li", {},
          el("span", { class: "dz-ico" }, initials(r.name_en || r.name_ar)),
          el("span", {}, el("b", {}, r.name_en || r.name_ar), el("small", {}, `Stall ${r.stall_label}`)),
          el("strong", {}, `${num(r.stamps)}`, el("small", {}, " stamps"))))
          .concat((fest.top_stalls || []).length ? [] : [el("li", { class: "dz-empty" }, "No stall visits yet.")]))),
      card("dz-chart",
        head("Stamps per day", el("span", { class: "dz-tag" }, "Last 7 days"), el("span", { class: "dz-orb small", "aria-hidden": "true" }, "↗")),
        el("p", { class: "dz-sub" }, `${totalDays.toLocaleString("en-GB")} stamps since the festival opened`),
        bars),
      card("dz-split",
        head("Young creators", el("span", { class: "dz-tag" }, "By area")),
        el("div", { class: "dz-split-body" }, ring,
          el("ul", { class: "dz-legend" }, areas.slice(0, 6).map((a) => {
            const sw = el("i", {}); sw.style.background = a.color;
            return el("li", {}, el("span", {}, a.label), el("b", {}, sw, `${Math.round((a.value / (youthTotal || 1)) * 100)}%`));
          })))),
      card("dz-recent",
        head("Recent payments", el("span", { class: "dz-count" }, String((earn.items || []).length)), pill("See all ›", () => goTo("payments"), "link")),
        recent.length ? el("ul", { class: "dz-tx" }, recent.map((e) => el("li", {},
          el("span", { class: "dz-ico" }, initials(e.student_name)),
          el("span", {}, el("b", {}, e.student_name || "Student"), el("small", {}, words(e.type))),
          el("span", { class: "dz-chip " + (e.status === "paid" ? "good" : e.status === "owed" ? "warn" : "") }, words(e.status)),
          el("small", { class: "dz-when" }, fmtWhen(e.created_at)),
          el("strong", {}, `${aed(e.amount_aed)} AED`)))) : el("p", { class: "dz-empty" }, "No payments yet.")));
    grid.querySelector(".dz-mini.clickable").addEventListener("click", () => goTo("payments"));

    return el("div", { class: "dz" },
      el("div", { class: "dz-top" },
        el("div", {}, el("p", { class: "dz-kicker" }, `${ov.edition_name || "Liwa Festival"}${range ? " · " + range : ""}`),
          el("h2", { class: "dz-title" }, "Festival at a glance")),
        el("div", { class: "dz-tools" }, toggle, el("span", { class: "dz-dl" }, dl,
          pill("Download CSV", () => Liwa.download(`${O}/dashboard/${dl.value}?format=csv`, `${dl.value}.csv`), "light")))),
      grid, tables);
  },
};

let SUB = null; // [menu item, page] while a grouped page is open
function render(node) {
  if (SUB) {
    const [parent, cur] = SUB;
    polish(node);
    const tabs = el("nav", { class: "sub-tabs", "aria-label": "In this section" }, GROUPS[parent].map(([k, label]) =>
      el("button", { type: "button", class: k === cur ? "on" : "", "aria-current": k === cur ? "page" : undefined, onclick: () => go(k) }, label)));
    node = el("div", { class: "sub-page" }, tabs, node);
  }
  show("main", node);
}
const go = safe(async (key) => {
  if (GROUPS[key]) key = GROUPS[key][0][0];
  const page = await views[key]();
  SUB = PARENT[key] ? [PARENT[key], key] : null;
  render(page);
});

(async () => {
  if (!(await Liwa.boot("organiser"))) return;
  const bar = nav(SECTIONS, go);
  show("nav", bar);
  go(bar.dataset.start);
})();
