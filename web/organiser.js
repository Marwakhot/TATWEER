"use strict";

const O = "/api/v1/organiser";
const ask = (msg, def) => { const v = prompt(msg, def ?? ""); if (v === null) throw new Error("Cancelled"); return v; };

const SECTIONS = [
  ["home", "Home"], ["dash", "Dashboard"], ["approvals", "Approvals"], ["users", "Users"],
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

// One series of bars (LIWA red) with a hover tooltip and a table toggle; rows = [{label, value, tip}]
function barChart(title, kicker, rows, opts = {}) {
  const wrap = el("section", { class: "chart" + (opts.compact ? " compact" : "") });
  const plot = el("div", { class: "chart-plot" }), tip = el("div", { class: "chart-tip hidden" });
  const tableBox = el("div", { class: "chart-table hidden" }, table(rows.map((r) => ({ [opts.labelName || "day"]: r.label, [opts.valueName || "value"]: r.value }))));
  const tbtn = el("button", { type: "button", class: "ghost", onclick: () => {
    const on = tableBox.classList.toggle("hidden"); plot.classList.toggle("hidden", !on); tbtn.textContent = on ? "Table" : "Chart"; } }, "Table");
  wrap.append(el("div", { class: "chart-head" }, el("div", {}, el("p", { class: "tag" }, kicker), el("h3", { class: "chart-title" }, title)),
                  el("div", { class: "chart-ctl" }, tbtn)), plot, tableBox);
  const W = 1000, H = opts.compact ? 210 : 250, L = 40, R = 8, T = 14, Bm = 26;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw));
  const top = step * Math.ceil(max / step);
  const y = (v) => T + (H - T - Bm) * (1 - v / top);
  const slot = (W - L - R) / Math.max(1, rows.length), bw = Math.max(2, Math.min(slot - 2, opts.barMax || 90));
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img", "aria-label": title });
  for (let v = 0; v <= top; v += step) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v ? "grid" : "base" }));
    const t = svgEl("text", { x: L - 8, y: y(v) + 4, class: "axis", "text-anchor": "end" }); t.textContent = v; svg.append(t);
  }
  const best = rows.reduce((m, r) => (r.value > (m?.value ?? -1) ? r : m), null);
  rows.forEach((r, i) => {
    const x0 = L + i * slot + (slot - bw) / 2, h = y(0) - y(r.value);
    if (r.value > 0) {
      const rr = Math.min(4, bw / 2, h);
      const bar = svgEl("path", { class: "cbar" + (r === best ? " best" : ""),
        d: `M${x0} ${y(0)} V${y(r.value) + rr} Q${x0} ${y(r.value)} ${x0 + rr} ${y(r.value)} H${x0 + bw - rr} Q${x0 + bw} ${y(r.value)} ${x0 + bw} ${y(r.value) + rr} V${y(0)} Z` });
      if (opts.color) bar.style.fill = opts.color;
      svg.append(bar);
    }
    const t = svgEl("text", { x: x0 + bw / 2, y: H - 8, class: "axis", "text-anchor": "middle" }); t.textContent = r.label; svg.append(t);
    const hit = svgEl("rect", { x: L + i * slot, y: T, width: slot, height: H - T - Bm, class: "hit" });
    hit.addEventListener("mouseenter", () => {
      tip.replaceChildren(el("b", {}, r.label), el("span", {}, r.tip || String(r.value)));
      tip.classList.remove("hidden");
      const pr = plot.getBoundingClientRect(), hr = hit.getBoundingClientRect();
      tip.style.left = `${Math.min(Math.max(80, hr.left - pr.left + hr.width / 2), pr.width - 80)}px`;
      tip.style.top = `${Math.max(0, (y(r.value) / H) * pr.height - 64)}px`;
    });
    hit.addEventListener("mouseleave", () => tip.classList.add("hidden"));
    svg.append(hit);
  });
  plot.append(svg, tip);
  if (!rows.some((r) => r.value)) plot.append(el("p", { class: "chart-empty" }, opts.empty || "No data yet."));
  return wrap;
}

// Ranked list with thin red bars (top stalls, topics, funnel steps)
function rankList(rows, valueLabel, color) {
  if (!rows.length) return el("p", { class: "muted" }, "No data yet.");
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el("ol", { class: "rank-list" }, rows.map((r, i) => {
    const bar = el("i", {}); bar.style.width = `${(r.value / max) * 100}%`; if (color) bar.style.background = color;
    return el("li", {}, el("b", {}, pad(i + 1)), el("span", { class: "rk-name" }, r.label, r.sub ? el("small", {}, r.sub) : null),
      el("span", { class: "rk-bar" }, bar), el("span", { class: "rk-val" }, `${r.display ?? r.value}${valueLabel ? " " + valueLabel : ""}`));
  }));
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
const mini = (pairs) => el("div", { class: "chart-tiles" }, pairs.map(([v, l, red]) => el("span", {}, el("b", { class: red ? "red" : "" }, String(v)), l)));
const countBy = (rows, key) => rows.reduce((m, r) => { const k = r[key] || "other"; m[k] = (m[k] || 0) + 1; return m; }, {});

const views = {
  async home() {
    const [ov, biz, stu, evs] = await Promise.all([
      Liwa.get(`${O}/dashboard/overview`),
      Liwa.get(`${O}/approvals?type=business`), Liwa.get(`${O}/approvals?type=student`), Liwa.get(`${O}/approvals?type=event`)]);
    const pending = biz.length + stu.length + evs.length;
    const range = ov.starts_on ? `${fmtDay(ov.starts_on)} – ${fmtDay(ov.ends_on)}` : "";
    return el("div", { class: "home" },
      el("section", { class: "biz-hero org-hero" },
        el("div", { class: "strip s1" }, el("img", { src: "/img/ch-festival.jpg", alt: "" })),
        el("div", { class: "strip s2" }, el("img", { src: "/img/liwa-race.jpg", alt: "" })),
        el("div", { class: "hero-mid" },
          el("p", { class: "tag" }, `(${ov.edition_name || "Liwa Festival"}${range ? " · " + range : ""})`),
          el("h2", { class: "display" }, "Welcome back"),
          el("p", { class: "hero-line" }, "You keep the festival running: approving who takes part, looking after young people and watching what it does for Al Dhafra."),
          el("button", { type: "button", class: "pill-link", onclick: () => goTo("approvals") },
            pending ? `${pending} waiting for approval` : "Nothing waiting for approval", el("span", {}, "→"))),
        el("div", { class: "strip s3" }, el("img", { src: "/img/ch-desert.jpg", alt: "" })),
        el("div", { class: "strip s4" }, el("img", { src: "/img/liwa-sunset.jpg", alt: "" }))));
  },

  async approvals() {
    const [biz, stu, evs] = await Promise.all(["business", "student", "event"].map((t) => Liwa.get(`${O}/approvals?type=${t}`)));
    const decide = (type, id) => [
      async () => { await Liwa.post(`${O}/approvals/${type}/${id}`, { decision: "approve" }); flash("Approved"); go("approvals"); },
      async () => { await Liwa.post(`${O}/approvals/${type}/${id}`, { decision: "reject", note: ask("Reason for rejection") }); flash("Rejected"); go("approvals"); }];
    const section = (title, lede, rows, view, cols, type, idOf, extra) => [
      el("h2", {}, `${title} · ${rows.length}`),
      el("p", { class: "muted" }, lede),
      rows.length ? table(rows.map(view), cols, (v) => {
        const r = rows[v._i], [yes, no] = decide(type, idOf(r));
        const approve = button("Approve", yes);
        if (type === "student" && !r.can_approve) { approve.disabled = true; approve.title = "Waiting for the guardian's consent"; }
        return [approve, button("Reject", no, "danger"), ...(extra ? extra(r) : [])];
      }) : el("p", { class: "empty-note" }, "Nothing waiting here.")];
    const total = biz.length + stu.length + evs.length;
    const side = el("aside", { class: "appr-side" }, box("(waiting for you)", `${total} to review`,
      hbars([{ label: "Businesses", value: biz.length, color: C.cyan }, { label: "Students", value: stu.length, color: C.green },
             { label: "Events", value: evs.length, color: C.ochre }]),
      el("p", { class: "muted appr-note" }, stu.some((r) => !r.can_approve) ? "Some under-18s are still waiting for a guardian's consent." : "Everyone here can be decided now.")));
    const main = el("div", { class: "appr-main" },
      ...section("Pending businesses", "Check the business is real and in Al Dhafra before approving it.", biz,
        (r, i) => ({ _i: i, business: r.name_en || r.name_ar, category: words(r.category), area: words(r.area), email: r.email,
                     whatsapp: r.whatsapp_number || "—", signed_up: fmtDay(r.created_at) }),
        ["business", "category", "area", "email", "whatsapp", "signed_up"], "business", (r) => r.user_id),
      ...section("Pending students", "Under-18s can only be approved once a guardian has given consent.", stu,
        (r, i) => ({ _i: i, student: r.full_name, studying_at: `${r.institution_name || "—"} (${words(r.education_level)})`, area: words(r.home_area),
                     under_18: r.is_minor ? "Yes" : "No", guardian_consent: words(r.consent_status) || "—", email: r.email }),
        ["student", "studying_at", "area", "under_18", "guardian_consent", "email"], "student", (r) => r.user_id,
        (r) => (r.proof_of_enrolment_url ? [button("Enrolment doc", () => Liwa.download(r.proof_of_enrolment_url, "enrolment"), "secondary")] : [])),
      ...section("Pending events", "Events go on the public calendar once you approve them.", evs,
        (r, i) => ({ _i: i, event: r.title_en || r.title_ar, type: words(r.type), area: words(r.area), starts: fmtWhen(r.starts_at),
                     capacity: r.capacity, price_aed: num(r.base_price_aed) ? aed(r.base_price_aed) : "Free" }),
        ["event", "type", "area", "starts", "capacity", "price_aed"], "event", (r) => r.id));
    polish(main);
    return el("div", { class: "approvals appr-split" }, main, side);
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
    const facts = (r) => el("div", { class: "ic-facts four" },
      el("span", {}, el("b", {}, String(num(r.gigs_completed))), "gigs"),
      el("span", {}, el("b", {}, String(num(r.stories_recorded))), "stories"),
      el("span", {}, el("b", {}, String(Math.round(num(r.volunteer_hours)))), "volunteer hrs"),
      el("span", {}, el("b", {}, String(num(r.internships_completed) + num(r.internships_active))), "internships"));
    const ambCard = (a) => el("article", { class: "intern-card amb-card" },
      el("div", { class: "ic-pic" }, el("img", { src: AREA_PIC[a.area] || AREA_PIC.other, alt: "", loading: "lazy" }),
        el("span", { class: "ic-status s-open" }, `Ambassador · ${words(a.area)}`)),
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(appointed ${fmtDay(a.appointed_at)} · ${num(a.endorsements_given)} endorsements)`),
        el("h3", {}, a.full_name),
        a.citation_en ? el("blockquote", { class: "amb-quote" }, a.citation_en) : null,
        facts(a),
        el("div", { class: "ic-actions" }, button("End role", endRole(a), "danger"))));
    const candCard = (c) => el("article", { class: "intern-card cand-card" },
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(${words(c.home_area) || "al dhafra"}${c.is_minor ? " · under 18" : ""})`),
        el("h3", {}, c.full_name),
        el("p", { class: "ic-dates" }, `Rating ${num(c.rating_avg).toFixed(1)} ★`),
        facts(c),
        el("div", { class: "ic-actions" }, button("Appoint", appoint(c)))));
    const filter = form([["area", "Area", "select", ["", ...AREAS]]], "Filter", async (d) => render(await views.ambassadors(d.area || "")));
    if (area) filter.elements.area.value = area;
    return el("div", { class: "card-page" },
      el("h2", {}, `Youth Ambassadors · ${current.length}`),
      el("p", { class: "muted" }, "Ambassadors lead the young people of their area: they endorse students to businesses and mentor interns. "
        + "They appear by first name on the public Youth page."),
      ...(current.length ? viewSwitch(el("div", { class: "intern-grid" }, current.map(ambCard)),
        table(current, ["full_name", "area", "citation_en", "appointed_at", "endorsements_given", "gigs_completed", "stories_recorded", "volunteer_hours"],
          (a) => [button("End role", endRole(a), "danger")])) : [el("p", { class: "empty-note" }, "No ambassadors yet. Appoint one from the candidates below.")]),
      el("h2", {}, "Candidates"),
      el("p", { class: "muted" }, "Active students ranked by what they've done. You decide."),
      filter,
      ...viewSwitch(el("div", { class: "intern-grid" }, candidates.map(candCard)),
        table(candidates, ["full_name", "home_area", "is_minor", "gigs_completed", "stories_recorded", "volunteer_hours", "internships_completed", "rating_avg"],
          (c) => [button("Appoint", appoint(c))])));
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
    const charts = el("div", { class: "users-charts" },
      box("(who is on the platform)", "By role", donut([
        { label: "Students", value: count("role", "student"), color: C.green },
        { label: "Businesses", value: count("role", "business"), color: C.cyan },
        { label: "Organisers", value: count("role", "organiser"), color: C.indigo }], [String(page.items.length), "users"])),
      box("(account status)", "By status", hbars([
        { label: "Active", value: count("status", "active"), color: C.green }, { label: "Pending", value: count("status", "pending"), color: C.ochre },
        { label: "Suspended", value: count("status", "suspended"), color: C.red }, { label: "Rejected", value: count("status", "rejected"), color: C.plum }])));
    return el("div", {}, charts, el("h2", {}, `Users (${page.total})`), filter,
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
    return el("div", {}, el("h2", {}, "Student payments record"), filter,
      el("p", {}, `Totals: owed ${page.totals_aed.owed} · paid ${page.totals_aed.paid} · void ${page.totals_aed.void} AED`), t,
      form([["funding_source", "Funding source", "select", ["committee", "business", "other"]], ["note", "Note"]], "Mark selected as paid",
        async (d) => {
          await Liwa.post(`${O}/earnings/mark-paid`, { ids: [...selected], ...d }); flash("Marked paid"); go("payments");
        }));
  },

  async audit() {
    const page = await Liwa.get(`${O}/audit-log?page_size=100`);
    return el("div", {}, el("h2", {}, "Audit log"), table(page.items, ["at", "action", "target_type", "target_id", "actor_user_id", "data"]));
  },


  async dashboard(query = "") {
    const editions = await Liwa.get(`${O}/festival-editions`);
    const label = (e) => `${e.name} ${e.year}${e.is_current ? " (current)" : ""}`;
    const f = form([["edition_id", "Edition", "select", ["", ...editions.map((e) => e.id)]], ["from", "From", "date"], ["to", "To", "date"]],
      "Apply", async (d) => render(await views.dashboard("?" + new URLSearchParams(d).toString())));
    [...f.elements.edition_id.options].forEach((o) => { const e = editions.find((x) => x.id === o.value); o.textContent = e ? label(e) : "Current edition"; });
    const params = new URLSearchParams(query.slice(1));
    for (const [k, v] of params) if (f.elements[k]) f.elements[k].value = v;
    const sep = query ? "&" : "?";
    const SECTS = ["overview", "festival", "returns", "orders", "youth", "heritage", "loop"];
    const get = (section) => Liwa.get(`${O}/dashboard/${section}${query}`);
    const [data, ints, ambs, earn] = await Promise.all([Promise.all(SECTS.map(get)),
      Liwa.get(`${O}/internships`), Liwa.get(`${O}/ambassadors`), Liwa.get(`${O}/earnings?page_size=100`)]);
    const [ov, fest, ret, ord, youth, her, loop] = data;
    // Tiles say what they cover: some are this edition, some today's accounts, the rest the chosen dates.
    const span = /[?&](from|to)=/.test(query) ? "chosen dates" : "all time";

    // youth by area and by level
    const byArea = {}, byLevel = {};
    for (const r of youth.active_students_by_area_and_level || []) {
      byArea[r.area || "other"] = (byArea[r.area || "other"] || 0) + num(r.students);
      byLevel[r.education_level || "other"] = (byLevel[r.education_level || "other"] || 0) + num(r.students);
    }
    // money by type
    const money = {};
    for (const e of earn.items || []) {
      const k = e.type; money[k] = money[k] || { owed: 0, paid: 0 };
      if (e.status === "owed") money[k].owed += num(e.amount_aed); if (e.status === "paid") money[k].paid += num(e.amount_aed);
    }
    const track = countBy(ints, "track"), intStatus = countBy(ints, "status"), ambArea = countBy(ambs, "area");
    const days = (fest.stamps_per_day || []);
    const peak = days.reduce((m, r) => (num(r.stamps) > num(m?.stamps) ? r : m), null);
    const avg = days.length ? Math.round(days.reduce((t, r) => t + num(r.stamps), 0) / days.length) : 0;

    // raw tables (Amsha's view), hidden until asked for
    const tables = el("div", { class: "dash-tables hidden" });
    data.forEach((d, i) => {
      const section = SECTS[i];
      tables.append(el("h2", {}, section, " ", button("CSV", () => Liwa.download(`${O}/dashboard/${section}${query}${sep}format=csv`, `${section}.csv`), "ghost")));
      tables.append(table(Object.entries(d).filter(([, v]) => v === null || typeof v !== "object").map(([k, v]) => ({ metric: words(k), value: v }))));
      for (const [k, v] of Object.entries(d)) if (Array.isArray(v) && v.length) tables.append(el("h3", {}, words(k)), table(v));
    });
    polish(tables);
    const charts = el("div", { class: "dash-charts" });
    const toggle = el("button", { type: "button", class: "ghost", onclick: () => {
      const showTables = tables.classList.toggle("hidden") === false;
      charts.classList.toggle("hidden", showTables);
      toggle.textContent = showTables ? "Back to the charts" : "Show the data as tables";
    } }, "Show the data as tables");

    charts.append(
      el("div", { class: "stat-row" },
        statTile(num(ov.passport_holders), `passport holders (${span})`), statTile(num(ov.stamps), "stamps (this edition)", null, true),
        statTile(num(ov.active_businesses), "active businesses (today)"), statTile(num(ov.active_students), "active students (today)")),
      el("div", { class: "stat-row" },
        statTile(Math.round(num(ov.volunteering_hours)), `volunteer hours (${span})`), statTile(aed(ov.youth_earnings_paid_aed), `AED paid to youth (${span})`),
        statTile(aed(ov.youth_earnings_owed_aed), `AED still owed (${span})`, "payments", num(ov.youth_earnings_owed_aed) > 0),
        statTile(num(her.story_sessions_completed), `story sessions (${span})`)),

      barChart("Stamps per day", "(passport stamps collected)",
        days.map((r) => ({ label: fmtDay(r.day), value: num(r.stamps), tip: `${num(r.stamps)} stamps` })),
        { valueName: "stamps", empty: "No stamps collected yet.", color: C.red }),
      mini([[peak ? fmtDay(peak.day) : "—", "busiest day", true], [peak ? num(peak.stamps) : 0, "stamps that day"], [avg, "stamps a day on average"],
            [ov.passport_holders ? (num(ov.stamps) / num(ov.passport_holders)).toFixed(1) : "0", "stamps per holder"]]),

      el("div", { class: "org-split" },
        box("(busiest stalls)", "Top stalls",
          rankList((fest.top_stalls || []).slice(0, 8).map((r) => ({ label: r.name_en || r.name_ar, sub: `Stall ${r.stall_label}`, value: num(r.stamps) })), "stamps", C.cyan)),
        box("(the passport loop)", "Stamp to customer",
          rankList((loop.funnel || []).map((r) => ({ label: words(r.step), value: num(r.holders) })), "holders", C.indigo),
          mini([[pct(loop.stamped_to_following_rate), "stamped → following", true], [pct(loop.following_to_converted_rate), "following → ordered"]]))),

      el("div", { class: "org-split even" },
        barChart("Young creators by area", "(active students)", Object.entries(byArea).sort((a, b) => b[1] - a[1])
          .map(([k, v]) => ({ label: words(k), value: v, tip: `${v} students` })), { compact: true, labelName: "area", valueName: "students", barMax: 70, color: C.green }),
        box("(where they study)", "School or university",
          rankList(Object.entries(byLevel).map(([k, v]) => ({ label: words(k), value: v })), "students", C.green),
          mini([[num(ov.active_students), "active students", true], [ambs.length, "ambassadors"]]))),

      el("div", { class: "org-split even" },
        barChart("Heritage topics", "(story sessions by topic)", (her.topics_covered || []).map((r) => ({ label: words(r.topic), value: num(r.sessions), tip: `${num(r.sessions)} sessions` })),
          { compact: true, labelName: "topic", valueName: "sessions", barMax: 60, color: C.ochre }),
        box("(stories and certificates)", "Heritage",
          mini([[num(her.story_sessions_completed), "story sessions", true], [num(her.certificates_issued), "certificates"]]),
          rankList((her.topics_covered || []).slice(0, 5).map((r) => ({ label: words(r.topic), value: num(r.sessions) })), "sessions", C.ochre))),

      el("div", { class: "org-split even" },
        barChart("Internships by track", `(${ints.length} internships)`, Object.entries(track).map(([k, v]) => ({ label: words(k), value: v, tip: `${v} internships` })),
          { compact: true, labelName: "track", valueName: "internships", barMax: 70, color: C.plum }),
        box("(where each internship is)", "Internship status",
          rankList(Object.entries(intStatus).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: words(k), value: v })), "", C.plum),
          mini([[ints.reduce((t, i) => t + num(i.seats_left), 0), "places left", true], [Object.keys(ambArea).length, "areas with an ambassador"]]))),

      el("div", { class: "org-split even" },
        box("(student payments)", "Money to young people",
          rankList(Object.entries(money).map(([k, v]) => ({ label: words(k), sub: `${aed(v.owed)} AED still owed`, value: Math.round(v.paid + v.owed), display: aed(v.paid + v.owed) })), "AED", C.indigo),
          mini([[aed(earn.totals_aed?.paid), "AED paid", true], [aed(earn.totals_aed?.owed), "AED owed"]])),
        box("(after the festival)", "Coming back",
          mini([[num(ret.holders_stamped_in_edition), "stamped holders"], [num(ret.unique_returning_holders), "came back"], [pct(ret.return_rate), "return rate", true]]),
          mini([[num(ord.post_festival_confirmed_orders), "orders after"], [num(ord.repeat_customers), "repeat customers"], [pct(ord.creator_code_share), "via creator codes", true]]))));

    return el("div", { class: "dash" },
      el("div", { class: "dash-filter" }, el("p", { class: "tag" }, `(showing ${ov.edition_name || "current edition"})`), f),
      el("div", { class: "dash-bar" }, toggle,
        el("span", { class: "csv-row" }, el("span", { class: "tag" }, "(download)"),
          SECTS.map((s) => button(`${s} CSV`, () => Liwa.download(`${O}/dashboard/${s}${query}${sep}format=csv`, `${s}.csv`), "ghost")))),
      charts, tables);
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
