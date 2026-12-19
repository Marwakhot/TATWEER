"use strict";
// The Approvals page: four decks of cards (businesses, students, events, internships). Open a deck and swipe
// right to approve, left to reject, up to leave a card for later; click a card to flip it.
// Loaded before organiser.js and uses its small helpers (cap, words, num, aed, fmtDay, fmtWhen, initials, O).

const DECKS = [
  ["business", "Businesses", "Farms, kitchens, makers and guides", "Check the business is real and in Al Dhafra before approving it."],
  ["student", "Students", "Young creators joining the festival", "Under-18s can only be approved once a guardian has given consent."],
  ["event", "Events", "Tours, workshops and evenings", "Events go on the public calendar once you approve them."],
  ["internship", "Internships", "Placements for students", "Choose who funds the stipend on the card, then approve or reject it."],
];
// The characters from the demo page stand on the decks; an internship is a student working with a business.
const DECK_ART = { business: ["farm"], student: ["student"], event: ["organiser"], internship: ["farm", "student"] };
const BIZ_PIC = { farm: "/img/ch-farms.jpg", date_grower: "/img/liwa-dates.jpg", food: "/img/ch-festival.jpg", crafts: "/img/ch-crafts.jpg",
                  family_business: "/img/ch-stories.jpg", tour_guide: "/img/ch-desert.jpg", experience: "/img/liwa-sunset.jpg", other: "/img/liwa-festival.jpg" };
const EVENT_PIC = { tour: "/img/ch-desert.jpg", heritage_site: "/img/liwa-fort.jpg", farm_visit: "/img/ch-farms.jpg", harvest: "/img/liwa-dates.jpg",
                    workshop: "/img/ch-crafts.jpg", seasonal_event: "/img/liwa-festival.jpg", other: "/img/liwa-night.jpg" };
const FUNDERS = [["", "Choose who pays…"], ["committee", "The committee"], ["business", "The business"], ["other", "Other"]];
const REASONS = ["Some information is missing", "It doesn't fit the festival", "We couldn't confirm the details"];

// Which deck the page opens on (the dashboard's "Approvals pending" list sets it); null shows all four.
let OPEN_DECK = null;

const pendingUrl = (type) => (type === "internship" ? `${O}/internships?status=pending` : `${O}/approvals?type=${type}`);
const itemId = (type, r) => (type === "business" || type === "student" ? r.user_id : r.id);
const linkTo = (href, label) => (href ? el("a", { href, target: "_blank", rel: "noopener noreferrer" }, label || href) : null);
const mapLink = (r) => (r.lat && r.lng ? linkTo(`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=14/${r.lat}/${r.lng}`, "Open the map") : null);
const bg = (node, url) => { if (url) node.style.backgroundImage = `url("${url}")`; return node; };
const price = (v) => (num(v) ? `${aed(v)} AED` : "Free");
const listed = (v) => (v || []).map(cap).join(", ");
const openingHours = (h) => {
  if (h === "by_appointment") return "By appointment";
  if (!h || typeof h !== "object") return null;
  return Object.entries(h).filter(([, v]) => v && v.length).map(([d, v]) => `${cap(d)} ${v.map((s) => `${s.open}–${s.close}`).join(", ")}`).join(" · ") || null;
};

// ---- what is printed on each card ----
const factGrid = (pairs, cls = "") => el("dl", { class: `sw-facts ${cls}` }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== "")
  .map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
const chipRow = (list) => el("div", { class: "sw-chips" }, list.filter(Boolean).map((c) => el("span", {}, c)));
const photo = (url, ...kids) => bg(el("div", { class: "sw-photo" }, ...kids), url);
const names = (en, ar) => [el("h3", {}, en || ar || "No name yet"), en && ar ? el("p", { class: "sw-ar", dir: "rtl", lang: "ar" }, ar) : null];
const blurb = (v, none) => el("p", { class: "sw-text" + (v ? "" : " none") }, v || none);

const FACES = {
  business(r) {
    const logo = bg(el("span", { class: "sw-logo" }, r.logo_url ? "" : initials(r.name_en || r.name_ar)), r.logo_url);
    return {
      front: [photo(r.cover_url || BIZ_PIC[r.category], logo),
        el("div", { class: "sw-main" },
          chipRow([cap(r.category), cap(r.area) || "Area not set"]),
          ...names(r.name_en, r.name_ar),
          blurb(r.story_en || r.story_ar, "They haven't written their story yet."),
          factGrid([["Welcomes visitors", r.welcomes_visitors ? "Yes" : "No"], ["Open", openingHours(r.opening_hours) || "Not set"],
                    ["Phone", r.phone || "Not given"], ["Signed up", fmtDay(r.created_at)]], "key"))],
      back: [factGrid([["English name", r.name_en], ["Arabic name", r.name_ar], ["Category", cap(r.category)], ["Area", cap(r.area)],
        ["Address", r.address_text], ["Location", mapLink(r) || "No map pin, so it can't be approved yet"], ["Opening hours", openingHours(r.opening_hours)],
        ["Email", linkTo(`mailto:${r.email}`, r.email)], ["Phone", r.phone], ["WhatsApp", r.whatsapp_number], ["Instagram", linkTo(r.instagram_url)],
        ["TikTok", linkTo(r.tiktok_url)], ["Snapchat", linkTo(r.snapchat_url)], ["Signed up", fmtDay(r.created_at)]])],
    };
  },
  student(r) {
    const c = r.consent;
    return {
      front: [photo(r.avatar_url, r.avatar_url ? null : el("b", { class: "sw-initials" }, initials(r.full_name)),
          r.is_minor ? el("span", { class: "sw-flag" }, "Under 18") : null),
        el("div", { class: "sw-main" },
          el("h3", {}, r.full_name),
          el("p", { class: "sw-sub" }, [r.institution_name || cap(r.education_level), cap(r.home_area)].filter(Boolean).join(" · ")),
          blurb(r.bio_en || r.bio_ar, "No bio yet."),
          chipRow([...(r.skills || []).map(cap), ...(r.platforms || []).map(cap)]),
          r.is_minor ? el("p", { class: "sw-consent" + (r.can_approve ? " ok" : "") },
            r.can_approve ? "✓ Guardian has given consent" : `Guardian consent: ${words(r.consent_status) || "none"}`) : null)],
      back: [factGrid([["Studying", [cap(r.education_level), r.grade_or_year].filter(Boolean).join(" · ")], ["School", r.institution_name],
          ["Lives in", cap(r.home_area)], ["Languages", listed(r.languages)], ["Email", linkTo(`mailto:${r.email}`, r.email)], ["Phone", r.phone],
          ["Signed up", fmtDay(r.created_at)],
          ["Guardian", c ? `${c.guardian_name} (${words(c.relationship)})` : r.is_minor ? "No consent request yet" : null],
          ["Guardian contact", c ? [c.guardian_phone, c.guardian_email].filter(Boolean).join(" · ") : null],
          ["Guardian consent", c ? cap(c.status) : null]]),
        r.proof_of_enrolment_url ? button("Enrolment document", () => Rawi.download(r.proof_of_enrolment_url, "enrolment"), "ghost sw-doc") : null],
    };
  },
  event(r) {
    const d = new Date(r.starts_at);
    return {
      front: [photo(EVENT_PIC[r.type], el("span", { class: "sw-date" }, el("b", {}, String(d.getDate())), d.toLocaleString("en-GB", { month: "short" }))),
        el("div", { class: "sw-main" },
          chipRow([cap(r.type), cap(r.area), r.family_friendly ? "Family friendly" : null]),
          ...names(r.title_en, r.title_ar),
          el("p", { class: "sw-sub" }, `Hosted by ${r.host_name_en || r.host_name_ar || "a business"}`),
          blurb(r.description_en || r.description_ar, "No description."),
          factGrid([["When", fmtWhen(r.starts_at)], ["Length", `${r.duration_minutes} minutes`], ["Places", r.capacity], ["Price", price(r.base_price_aed)]], "key"))],
      back: [factGrid([["Host", r.host_name_en || r.host_name_ar], ["Starts", fmtWhen(r.starts_at)], ["Ends", fmtWhen(r.ends_at)],
        ["Where", r.location_text], ["Map", mapLink(r)], ["Places", r.capacity], ["Price", price(r.base_price_aed)], ["Interests", listed(r.interests)],
        ["Minimum age", r.min_age ? `${r.min_age}+` : "Any age"], ["Family friendly", r.family_friendly ? "Yes" : "No"],
        ["Gives a stamp", r.gives_stamp ? "Yes" : "No"], ["Volunteer places", r.volunteer_slots],
        ["Members only", r.min_tier_id ? "Yes, for a passport level" : "No"], ["Accessibility", r.accessibility_notes_en]])],
    };
  },
  internship(r) {
    // Who funds the stipend is chosen on the card itself. Nothing is picked to begin with.
    const other = el("input", { type: "text", maxlength: "200", placeholder: "Type who is paying", "aria-label": "Who is paying" });
    const pick = el("select", {}, FUNDERS.map(([v, label]) => el("option", { value: v }, label)));
    pick.value = r.funder || ""; other.value = r.funder_other || ""; other.hidden = pick.value !== "other";
    const fund = el("div", { class: "sw-fund" }, el("label", {}, "Who funds the stipend?", pick), other);
    const changed = () => {
      r.funder = pick.value; r.funder_other = other.value.trim();
      other.hidden = pick.value !== "other";
      fund.classList.remove("ask");
      fund.dispatchEvent(new CustomEvent("sw-change", { bubbles: true }));
    };
    pick.addEventListener("change", () => { changed(); if (!other.hidden) other.focus(); });
    other.addEventListener("input", changed);
    return {
      front: [photo(TRACK_PIC[r.track] || "/img/ch-festival.jpg"),
        el("div", { class: "sw-main" },
          chipRow([cap(r.track), cap(r.area)]),
          ...names(r.title_en, r.title_ar),
          el("p", { class: "sw-sub" }, `${r.business_name_en || r.business_name_ar} · ${fmtDay(r.starts_on)} – ${fmtDay(r.ends_on)}`),
          blurb(r.description_en || r.description_ar, "No description."),
          factGrid([["Stipend", num(r.stipend_aed) ? `${aed(r.stipend_aed)} AED` : "None"], ["Hours", `${r.hours_per_week} a week`], ["Places", r.seats],
                    ["They asked for", cap(r.funding_requested)]], "key"),
          fund)],
      back: [blurb(r.description_en || r.description_ar, "No description."),
        factGrid([["Business", r.business_name_en || r.business_name_ar], ["Supervisor", r.supervisor_name], ["Starts", fmtDay(r.starts_on)], ["Ends", fmtDay(r.ends_on)],
          ["Hours a week", r.hours_per_week], ["Places", r.seats], ["Stipend", num(r.stipend_aed) ? `${aed(r.stipend_aed)} AED each` : "None"],
          ["Minimum age", r.min_age ? `${r.min_age}+` : "Any age"], ["Area", cap(r.area)], ["Sent", fmtDay(r.created_at)]])],
    };
  },
};

// Why a card can't be decided yet ("" when it can). `deciding` is "approve" or "reject".
function blocked(type, r, deciding) {
  if (type === "student" && deciding === "approve" && !r.can_approve) return "This student is under 18. Their guardian has to give consent before you can approve them.";
  if (type === "internship" && !r.funder) return "First choose who funds the stipend.";
  if (type === "internship" && r.funder === "other" && !r.funder_other) return "Type who is paying the stipend first.";
  return "";
}

function sendDecision(type, r, decision, note) {
  if (type !== "internship") return Rawi.post(`${O}/approvals/${type}/${itemId(type, r)}`, { decision, note });
  return Rawi.post(`${O}/internships/${r.id}/decision`, { decision, note, ...(decision === "approve"
    ? { funding_source: r.funder, funding_other: r.funder === "other" ? r.funder_other : undefined } : {}) });
}

// ---- one deck, opened: the stack, the count and the buttons under it (the deck itself is in swipe.js) ----
function swipeStage(type, rows, onDecided) {
  return swipeDeck({ kind: type, rows, label: cap(type), face: FACES[type], askReason: true, reasons: REASONS,
    title: (r) => r.name_en || r.full_name || r.title_en || r.name_ar || r.title_ar,
    blocked: (r, what) => blocked(type, r, what), send: (r, decision, note) => sendDecision(type, r, decision, note),
    empty: `No ${DECKS.find(([k]) => k === type)[1].toLowerCase()} are waiting for you.`, onDecided: (r) => onDecided(type, r),
    onRefuse: type !== "internship" ? null : (card, r) => {
      card.flip(false);
      card.querySelector(".sw-fund").classList.add("ask");
      card.querySelector(r.funder === "other" ? ".sw-fund input" : ".sw-fund select").focus({ preventScroll: true });
    } });
}

// ---- the table of everything that was ever sent for approval ----
function approvalsTable() {
  let rows = [], type = "", status = "";
  const body = el("div", { class: "og-scroll" });
  const pills = (label, options, get, set) => {
    const group = el("div", { class: "og-pills", role: "group", "aria-label": label });
    group.draw = () => group.replaceChildren(...options.map(([k, name]) => el("button", { type: "button", class: "ghost" + (get() === k ? " on" : ""), "aria-pressed": String(get() === k),
      onclick: () => { set(k); draw(); } }, name)));
    return group;
  };
  const kinds = pills("Type", [["", "All approvals"], ...DECKS.map(([k, name]) => [k, name])], () => type, (k) => { type = k; });
  const states = pills("Status", [["", "Any status"], ["approved", "Approved"], ["rejected", "Rejected"], ["pending", "Pending"]], () => status, (k) => { status = k; });
  const total = el("span", { class: "og-total" });
  const CHIP = { approved: "good", pending: "wait", rejected: "bad" };
  function draw() {
    kinds.draw(); states.draw();
    const list = rows.filter((r) => (!type || r.type === type) && (!status || r.status === status));
    total.textContent = `${list.length} shown`;
    body.replaceChildren(list.length ? el("table", { class: "og-table" },
      el("thead", {}, el("tr", {}, ["Name", "Type", "About", "Area", "Status", "Sent", "Decided", "Note"].map((h) => el("th", {}, h)))),
      el("tbody", {}, list.map((r) => el("tr", {}, el("td", {}, el("b", {}, r.name || "—")), el("td", {}, cap(r.type)), el("td", {}, (r.type === "business" ? cap(r.detail) : words(r.detail)) || "—"),
        el("td", {}, cap(r.area) || "—"), el("td", {}, el("span", { class: `t-chip ${CHIP[r.status]}` }, r.status)),
        el("td", {}, fmtDay(r.submitted_at)), el("td", {}, r.decided_at ? fmtDay(r.decided_at) : "—"), el("td", {}, r.note || "—")))))
      : el("p", { class: "empty-note" }, "Nothing here."));
  }
  const node = el("section", { class: "og-card og-all" },
    el("div", { class: "og-head" }, el("h3", {}, "All approvals"), total), el("div", { class: "og-filters" }, kinds, states), body);
  node.load = async () => { rows = await Rawi.get(`${O}/approvals/overview`); draw(); };
  node.filter = (t, s) => { type = t; status = s; draw(); };
  return node;
}

// The character standing on a deck, with the hand that was cut out of the drawing put back in its place.
const character = (who) => el("span", { class: `og-char ${who}` }, el("img", { class: "og-body", src: `/img/demo/${who}.webp?v=10`, alt: "", draggable: "false" }),
  who === "student" ? null : el("img", { class: "og-hand", src: `/img/demo/${who}-hand.webp?v=10`, alt: "", draggable: "false" }));

async function approvalsView() {
  const all = approvalsTable();
  const [found] = await Promise.all([Promise.all(DECKS.map(async ([k]) => [k, await Rawi.get(pendingUrl(k))])), all.load()]);
  const lists = Object.fromEntries(found);
  const area = el("div", { class: "og-decks-area" });

  const showDecks = () => {
    OPEN_DECK = null;
    area.replaceChildren(
      el("p", { class: "og-lede" }, "Pick a deck, then swipe: right to approve, left to reject, up to leave it for later."),
      el("div", { class: "og-decks" }, DECKS.map(([k, label, sub]) => el("button", { type: "button", class: `ghost og-deck k-${k}`, onclick: () => openDeck(k, true) },
        el("span", { class: "og-pile", "aria-hidden": "true" }, el("i", {}), el("i", {}), el("span", { class: "og-tile" }, DECK_ART[k].map(character))),
        el("span", { class: "og-deck-count" + (lists[k].length ? "" : " zero"), "aria-label": `${lists[k].length} waiting` }, String(lists[k].length)),
        el("strong", {}, label), el("small", {}, sub)))));
    all.filter("", "");
  };
  const openDeck = (type, focus) => {
    OPEN_DECK = type;
    const [, label, , lede] = DECKS.find(([k]) => k === type);
    const switcher = el("div", { class: "og-pills" });
    const drawSwitcher = () => switcher.replaceChildren(...DECKS.map(([k, name]) => el("button", { type: "button", class: "ghost" + (k === type ? " on" : ""), "aria-pressed": String(k === type),
      onclick: () => openDeck(k, true) }, name, el("i", {}, String(lists[k].length)))));
    drawSwitcher();
    const stage = swipeStage(type, lists[type], safe(async (t, r) => {
      lists[t] = lists[t].filter((x) => x !== r); drawSwitcher();
      await all.load();
    }));
    area.replaceChildren(el("div", { class: "og-deck-bar is-open" }, el("button", { type: "button", class: "ghost og-back", onclick: showDecks }, "← All decks"),
      el("div", { class: "og-deck-name" }, el("h2", {}, label), el("p", {}, lede)), switcher), stage);
    all.filter(type, "approved"); // under an open deck: what has been approved in it (the filters change that)
    if (focus) stage.focus({ preventScroll: true });
  };
  if (OPEN_DECK) openDeck(OPEN_DECK); else showDecks();
  return el("div", { class: "og" }, area, all);
}
