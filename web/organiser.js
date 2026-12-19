"use strict";

const O = "/api/v1/organiser";
const ask = (msg, def) => { const v = prompt(msg, def ?? ""); if (v === null) throw new Error("Cancelled"); return v; };

const SECTIONS = [
  ["dash", "Dashboard"], ["approvals", "Approvals"], ["ambassadors", "Ambassadors"], ["checks", "Reports & audit"],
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
const C = { red: "#c90e14", green: "#0f8d7f", blue: "#3286dc" };
const fmtDay = (d) => (d ? new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—");
const fmtWhen = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const TRACK_PIC = { documenting: "/img/ch-stories.jpg", marketing: "/img/ch-crafts.jpg", guiding: "/img/ch-desert.jpg",
                    hosting: "/img/ch-festival.jpg", operations: "/img/ch-farms.jpg" };
const AREA_PIC = { liwa: "/img/liwa-fort.jpg", madinat_zayed: "/img/liwa-festival.jpg", ghayathi: "/img/rub-sunset.jpg", ruwais: "/img/liwa-night.jpg",
                   mirfa: "/img/sarab.jpg", sila: "/img/liwa-sunset.jpg", delma: "/img/liwa-race.jpg", other: "/img/camel.jpg" };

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

const initials = (name) => (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase();
const DZ = ["#f5c26b", "#ff8a5c", "#e8262a", "#7cc6b4", "#8f9cf5", "#c58fd8", "#e0d6c8", "#5fa8d3"];

// ---- the dashboard's cards and charts ----
const ogCard = (cls, title, right, ...kids) => el("section", { class: `og-card ${cls}` }, el("div", { class: "og-head" }, el("h3", {}, title), right), ...kids);

// Days without stamps count as 0, so the line has no holes: from the opening day to today (or the last day).
function everyDay(rows, edition) {
  const by = Object.fromEntries((rows || []).map((r) => [String(r.day).slice(0, 10), num(r.stamps)]));
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const keys = Object.keys(by).sort(), today = iso(new Date());
  const from = [edition.starts_on, ...keys].sort()[0];
  const to = [today < edition.ends_on ? today : edition.ends_on, ...keys].sort().pop();
  const out = [];
  for (const d = new Date(from + "T00:00:00"); iso(d) <= to; d.setDate(d.getDate() + 1)) out.push({ day: iso(d), stamps: by[iso(d)] || 0 });
  return out;
}

const isToday = (day) => new Date(day + "T00:00:00").toDateString() === new Date().toDateString();
const dayName = (day) => (isToday(day) ? "Today" : fmtDay(day));

// Stamps per day as a line. Moving over it (or using the arrow keys) shows one day's number.
function lineChart(points) {
  if (!points.some((p) => p.stamps)) return el("p", { class: "empty-note" }, "No stamps collected yet.");
  const tip = el("div", { class: "og-tip" }, el("b", {}), el("span", {})); tip.hidden = true;
  const chart = el("div", { class: "og-line", tabindex: "0", role: "img",
    "aria-label": "Stamps per day: " + points.map((p) => `${fmtDay(p.day)} ${p.stamps}`).join(", ") }, tip);
  const max = Math.max(...points.map((p) => p.stamps));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000].find((s) => max / s <= 4) || Math.ceil(max / 4);
  const ceil = Math.ceil(max / step) * step, H = 280, L = 44, R = 24, T = 26, B = 34;
  const clamp = (i) => Math.max(0, Math.min(points.length - 1, i));
  let at = -1, place = () => {};
  function draw() {
    const W = chart.clientWidth;
    if (!W) return;
    const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1)), y = (v) => H - B - (v / ceil) * (H - T - B);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, "aria-hidden": "true" });
    const label = (tx, ty, str, cls, anchor = "middle") => { const t = svgEl("text", { x: tx, y: ty, class: cls, "text-anchor": anchor }); t.textContent = str; svg.append(t); };
    for (let v = 0; v <= ceil; v += step) {
      svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "og-rule" }));
      label(L - 10, y(v) + 4, String(v), "og-tick", "end");
    }
    const every = Math.ceil(points.length / Math.max(2, Math.floor((W - L - R) / 64)));
    points.forEach((p, i) => { if (i % every === 0) label(x(i), H - 10, dayName(p.day), "og-tick"); });
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.stamps)}`).join("");
    svg.append(svgEl("path", { d: `${line}L${x(points.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`, class: "og-area" }), svgEl("path", { d: line, class: "og-path" }));
    const cross = svgEl("line", { y1: T, y2: H - B, class: "og-cross" });
    svg.append(cross);
    const dots = points.map((p, i) => { const c = svgEl("circle", { cx: x(i), cy: y(p.stamps), r: 5, class: "og-dot" }); svg.append(c); return c; });
    const peak = points.findIndex((p) => p.stamps === max);
    label(x(peak), y(max) - 13, String(max), "og-peak");
    chart.querySelector("svg")?.remove(); chart.prepend(svg);
    place = (i) => {
      at = i; tip.hidden = i < 0; cross.style.opacity = i < 0 ? 0 : 1;
      dots.forEach((c, k) => c.classList.toggle("on", k === i));
      if (i < 0) return;
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i));
      tip.firstChild.textContent = `${points[i].stamps} stamps`; tip.lastChild.textContent = isToday(points[i].day) ? "today so far" : fmtDay(points[i].day);
      tip.style.left = `${Math.min(W - 60, Math.max(60, x(i)))}px`; tip.style.top = `${y(points[i].stamps)}px`;
      tip.classList.toggle("below", y(points[i].stamps) < 90);
    };
    place(at);
    chart.onpointermove = (e) => place(clamp(Math.round(((e.clientX - chart.getBoundingClientRect().left - L) / Math.max(1, W - L - R)) * (points.length - 1))));
  }
  chart.onpointerleave = () => place(-1);
  chart.onfocus = () => { if (chart.matches(":focus-visible")) place(points.length - 1); };
  chart.onblur = () => place(-1);
  chart.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); place(clamp(at + d)); }
  };
  new ResizeObserver(draw).observe(chart);
  return chart;
}

// Horizontal bars from zero, each with its name and number. Rows with `open` are buttons.
function barRows(rows, max = Math.max(...rows.map((r) => r.value))) {
  return el("div", { class: "og-bars" }, rows.map((r) => {
    const fill = el("i", {}); fill.style.width = `${(r.value / Math.max(1, max)) * 100}%`;
    return el(r.open ? "button" : "div", { type: r.open ? "button" : undefined, class: "og-bar" + (r.open ? " ghost" : ""), onclick: r.open, title: r.open ? "See this stall's statistics" : undefined },
      el("span", { class: "og-bar-name" }, r.label, r.sub ? el("small", {}, r.sub) : null), el("span", { class: "og-bar-track" }, fill), el("b", {}, String(r.value)));
  }));
}

// Small upright bars for the hours of the day, each with its number on top.
function hourBars(rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el("div", { class: "og-hours", role: "img", "aria-label": "Stamps by hour: " + rows.map((r) => `${r.label} ${r.value}`).join(", ") }, rows.map((r, i) => {
    const bar = el("i", {}); bar.style.height = `${(r.value / max) * 190}px`;
    return el("span", { title: `${r.label}: ${r.value} stamps` }, el("b", {}, String(r.value)), bar, el("small", {}, i % 3 ? "" : r.label));
  }));
}

// The five busiest stalls, or the five quietest. Both are drawn on the same scale, so quiet looks quiet.
function stallsCard(stalls) {
  const body = el("div", {}), max = Math.max(1, ...stalls.map((s) => s.stamps));
  const choose = el("div", { class: "og-pills" });
  const open = (s) => safe(async () => { render(await stallView(s.stall_id)); window.scrollTo({ top: 0, behavior: "smooth" }); });
  const draw = (least) => {
    choose.replaceChildren(...[["Busiest", false], ["Least busy", true]].map(([label, v]) =>
      el("button", { type: "button", class: "ghost" + (v === least ? " on" : ""), "aria-pressed": String(v === least), onclick: () => draw(v) }, label)));
    const five = least ? [...stalls].reverse().slice(0, 5) : stalls.slice(0, 5);
    body.replaceChildren(five.length ? barRows(five.map((s) => ({ label: s.name_en || s.name_ar, sub: `Stall ${s.stall_label}`, value: s.stamps, open: open(s) })), max)
      : el("p", { class: "empty-note" }, "No stalls in this edition yet."));
  };
  draw(false);
  return ogCard("og-stalls", "Stalls by footfall", choose, el("p", { class: "og-sub" }, "Stamps collected at each stall. Click a bar for that stall's statistics."), body);
}

const views = {
  approvals: () => approvalsView(),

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
    const ROLES = [["student", "Students", C.blue], ["business", "Businesses", C.green], ["organiser", "Organisers", C.red]];
    const [data, stalls, ambs, earn, waiting, people] = await Promise.all([
      Promise.all(SECTS.map((s) => Liwa.get(`${O}/dashboard/${s}`))), Liwa.get(`${O}/dashboard/stalls`),
      Liwa.get(`${O}/ambassadors`), Liwa.get(`${O}/earnings?page_size=100`),
      Promise.all(DECKS.map(([k]) => Liwa.get(pendingUrl(k)))),
      Promise.all(ROLES.map(([r]) => Liwa.get(`${O}/users?role=${r}&page_size=1`)))]);
    const [ov, fest] = data;
    const range = ov.starts_on ? `${fmtDay(ov.starts_on)} – ${fmtDay(ov.ends_on)}` : "";

    // the raw numbers, as tables and CSV downloads, for anyone who wants them
    const tables = el("div", { class: "dash-tables hidden" });
    data.forEach((d, i) => {
      const section = SECTS[i];
      tables.append(el("h2", {}, section, " ", button("CSV", () => Liwa.download(`${O}/dashboard/${section}?format=csv`, `${section}.csv`), "ghost")));
      tables.append(table(Object.entries(d).filter(([, v]) => v === null || typeof v !== "object").map(([k, v]) => ({ metric: words(k), value: v }))));
      for (const [k, v] of Object.entries(d)) if (Array.isArray(v) && v.length) tables.append(el("h3", {}, words(k)), table(v));
    });
    polish(tables);

    const pill = (label, onclick, cls = "") => el("button", { type: "button", class: "ghost dz-pill " + cls, onclick }, label);
    const dl = el("select", { class: "dz-select", "aria-label": "Section to download" }, SECTS.map((s) => el("option", { value: s }, words(s))));
    const toggle = pill("Data tables", () => {
      const on = tables.classList.toggle("hidden") === false;
      grid.classList.toggle("hidden", on); toggle.textContent = on ? "Back to the dashboard" : "Data tables";
    });

    const recent = [...(earn.items || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
    const pending = waiting.reduce((t, l) => t + l.length, 0);
    const roles = ROLES.map(([, label, color], i) => ({ label, value: people[i].total, color }));

    const grid = el("div", { class: "og-grid" },
      ogCard("og-footfall", "Footfall", null,
        el("p", { class: "og-sub" }, "Passport stamps collected each day, at stalls and events"),
        lineChart(everyDay(fest.stamps_per_day, ov))),
      ogCard("og-pending", "Approvals pending", el("span", { class: "og-total" }, String(pending)),
        el("div", { class: "og-tickets" }, DECKS.map(([k, label], i) => el("button", { type: "button", class: `ghost og-ticket k-${k}`,
          "aria-label": `${label}: ${waiting[i].length} pending`, onclick: () => { OPEN_DECK = k; goTo("approvals"); } }, el("span", {}, label), el("b", {}, String(waiting[i].length)))))),
      stallsCard(stalls),
      ogCard("og-roles", "Who is on the platform", null, donut(roles, [String(roles.reduce((t, r) => t + r.value, 0)), "people"])),
      ogCard("og-ambs", `Ambassadors · ${ambs.length}`, pill("Manage ›", () => goTo("ambassadors"), "link"),
        el("div", { class: "dz-avatars" }, ambs.length ? ambs.slice(0, 6).map((a, i) => {
          const b = el("button", { type: "button", class: "ghost dz-face", title: `${a.full_name} · ${words(a.area)}`, onclick: safe(() => openReport(a.student_id)) }, initials(a.full_name));
          b.style.background = DZ[i % DZ.length];
          return b;
        }) : el("small", { class: "dz-empty" }, "No ambassadors yet."))),
      ogCard("og-recent", "Recent payments", pill("See all ›", () => goTo("payments"), "link"),
        recent.length ? el("ul", { class: "dz-tx" }, recent.map((e) => el("li", {},
          el("span", { class: "dz-ico" }, initials(e.student_name)),
          el("span", {}, el("b", {}, e.student_name || "Student"), el("small", {}, words(e.type))),
          el("span", { class: "dz-chip " + (e.status === "paid" ? "good" : e.status === "owed" ? "warn" : "") }, words(e.status)),
          el("small", { class: "dz-when" }, fmtWhen(e.created_at)),
          el("strong", {}, `${aed(e.amount_aed)} AED`)))) : el("p", { class: "dz-empty" }, "No payments yet.")));

    return el("div", { class: "dz og" },
      el("div", { class: "dz-top" },
        el("div", {}, el("p", { class: "dz-kicker" }, `${ov.edition_name || "Liwa Festival"}${range ? " · " + range : ""}`),
          el("h2", { class: "dz-title" }, "Festival at a glance")),
        el("div", { class: "dz-tools" }, toggle, el("span", { class: "dz-dl" }, dl,
          pill("Download CSV", () => Liwa.download(`${O}/dashboard/${dl.value}?format=csv`, `${dl.value}.csv`), "light")))),
      grid, tables);
  },
};

// One stall's statistics, opened from its bar on the dashboard.
async function stallView(id) {
  const s = await Liwa.get(`${O}/dashboard/stalls/${id}`);
  const best = (s.stamps_per_day || []).reduce((m, r) => (r.stamps > (m ? m.stamps : 0) ? r : m), null);
  const stat = (label, value, sub) => el("div", { class: "og-stat" }, el("span", {}, label), el("b", {}, String(value)), sub ? el("small", {}, sub) : null);
  const byHour = Object.fromEntries((s.stamps_per_hour || []).map((r) => [r.hour, r.stamps])), used = Object.keys(byHour).map(Number);
  const first = Math.min(...used), hours = used.length ? Array.from({ length: Math.max(...used) - first + 1 }, (_, i) => first + i) : [];
  const clock = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
  return el("div", { class: "dz og" },
    el("div", { class: "og-deck-bar" }, el("button", { type: "button", class: "ghost og-back", onclick: () => go("dashboard") }, "← Dashboard")),
    el("div", { class: "og-deck-title" }, el("h2", {}, s.name_en || s.name_ar), el("p", {}, `Stall ${s.stall_label} · ${cap(s.category)}${s.area ? " · " + cap(s.area) : ""}`)),
    el("div", { class: "og-stats" },
      stat("Stamps collected", s.stamps, "one per visitor"), stat("Rank", `${s.rank} of ${s.stalls}`, "by stamps"),
      stat("Share of stall stamps", pct(s.share_of_stall_stamps), `average stall: ${num(s.average_stamps_per_stall).toFixed(0)} stamps`),
      stat("Busiest day", best ? fmtDay(best.day) : "—", best ? `${best.stamps} stamps` : "no stamps yet"),
      stat("New followers", s.followers_gained, "during the festival"), stat("Orders", s.orders_in_edition, "confirmed during the festival")),
    el("div", { class: "og-grid" },
      ogCard("og-half", "Footfall at this stall", null, el("p", { class: "og-sub" }, "Stamps collected each day"), lineChart(everyDay(s.stamps_per_day, s))),
      ogCard("og-half", "Time of day", null, el("p", { class: "og-sub" }, "Stamps by hour, all festival days together"),
        hours.length ? hourBars(hours.map((h) => ({ label: clock(h), value: byHour[h] || 0 }))) : el("p", { class: "empty-note" }, "No stamps collected yet."))));
}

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
