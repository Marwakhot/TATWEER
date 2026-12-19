"use strict";

const B = "/api/v1/business";
const ask = (msg, def) => { const v = prompt(msg, def || ""); if (v === null) throw new Error("Cancelled"); return v; };
let ME = null;

const SECTIONS = [
  ["home", "Home"], ["money", "Overview"], ["profile", "Profile"], ["shop", "Inventory"], ["gigs", "Gigs & internships"],
  ["people", "Collaborations"], ["events", "Events"],
  ["notifications", "Notifications"],
];
// Menu items that hold two pages, shown as tabs at the top of the page.
const GROUPS = {
  shop: [["products", "Products"], ["orders", "Orders"]],
  people: [["students", "Students"], ["collabs", "Collaborations"]],
  money: [["results", "Results"], ["earnings", "Payments"]],
  gigs: [["gigs", "Gigs"], ["internships", "Internships"]],
};
const PARENT = Object.fromEntries(Object.entries(GROUPS).flatMap(([p, subs]) => subs.map(([k]) => [k, p])));
// Open a page from inside another one, keeping the menu in step.
function openPage(key) {
  const p = PARENT[key] || key;
  for (const b of document.querySelectorAll(".dock [data-key]")) {
    const on = b.dataset.key === p; b.classList.toggle("active", on);
    if (on) { document.getElementById("section-title").textContent = b.dataset.label; document.body.dataset.section = p; }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  go(key);
}

// ---- visuals for the minimalist business theme (front end only) ----
const PICS = ["/img/ch-farms.jpg", "/img/ch-crafts.jpg", "/img/ch-festival.jpg", "/img/ch-stories.jpg",
              "/img/ch-desert.jpg", "/img/ch-creators.jpg", "/img/hero-lanterns.jpg"];
// realistic photos (img/products) matched to a gig or internship by keywords in its title
const REAL = [[/storyteller/i, "/img/ch-creators.jpg"], [/guide|visit/i, "seasonal-vegetable-box"], [/herb|garden/i, "kitchen-garden"],
  [/breakfast|egg/i, "breakfast-table"], [/pollinat|palm|date/i, "lulu-dates-1kg"], [/rutab|tasting/i, "fresh-rutab-500g"], [/harvest/i, "khalas-dates-1kg"],
  [/sadu|weav/i, "sadu-weaving-class"], [/pottery/i, "pottery-class"], [/honey/i, "honey-comb"], [/camel/i, "camel-milk-1l"],
  [/luqaimat|kitchen|hosting|food/i, "luqaimat-box"], [/guide|visit|tour/i, "private-family-tour"], [/dune|desert|trail/i, "sunrise-dune-walk"],
  [/story|photo|film|reel|video/i, "/img/ch-creators.jpg"], [/market/i, "woven-wall-hanging"]];
const realPic = (title, i = 0) => {
  const hit = REAL.find(([re]) => re.test(title || ""));
  const k = hit ? hit[1] : ["palm-frond-basket", "/img/ch-creators.jpg", "kitchen-garden"][i % 3];
  return k.startsWith("/") ? k : `/img/products/${k}.jpg`;
};
const pic = (i) => PICS[((i % PICS.length) + PICS.length) % PICS.length];
const EVENT_REAL = { tour: "/img/products/sunrise-dune-walk.jpg", heritage_site: "/img/products/pearl-diving-story-session.jpg",
  farm_visit: "/img/products/kitchen-garden.jpg", harvest: "/img/products/khalas-dates-1kg.jpg", workshop: "/img/products/pottery-class.jpg",
  seasonal_event: "/img/products/salt-flats-tour.jpg", other: "/img/products/private-family-tour.jpg" };
const EVENT_PIC = { tour: "/img/ch-desert.jpg", heritage_site: "/img/ch-stories.jpg", farm_visit: "/img/ch-farms.jpg", harvest: "/img/ch-farms.jpg",
                    workshop: "/img/ch-crafts.jpg", seasonal_event: "/img/ch-festival.jpg", other: "/img/hero-lanterns.jpg" };
const pad = (n) => String(n).padStart(2, "0");
const words = (v) => (v || "").toString().replace(/_/g, " ");

// A horizontal, snapping carousel with arrows and a live counter.
function carousel(items, label) {
  const track = el("div", { class: "car-track" }, items);
  const count = el("span", { class: "car-count" }, `01 / ${pad(items.length)}`);
  const step = (dir) => () => track.scrollBy({ left: dir * (track.clientWidth * 0.8), behavior: "smooth" });
  track.addEventListener("scroll", () => {
    const w = items[0] ? items[0].getBoundingClientRect().width : 1;
    count.textContent = `${pad(Math.min(items.length, Math.round(track.scrollLeft / (w + 16)) + 1))} / ${pad(items.length)}`;
  }, { passive: true });
  return el("div", { class: "car" },
    el("div", { class: "car-bar" }, el("span", { class: "tag" }, label), el("span", { class: "car-nav" },
      count, el("button", { type: "button", class: "ghost round", onclick: step(-1), "aria-label": "Previous" }, "←"),
      el("button", { type: "button", class: "ghost round", onclick: step(1), "aria-label": "Next" }, "→"))),
    track);
}

// A row of cards pinned in place while the page scrolls past it: scrolling down moves the cards sideways, from the
// first to the last, then the page carries on. Cards grow towards the middle and lean away at the edges.
function scrollCarousel(cards, label) {
  const track = el("div", { class: "sc-track", "aria-label": "Products" }, cards);
  const count = el("span", { class: "car-count" }, `01 / ${pad(cards.length)}`);
  const bar = el("i", {});
  const sticky = el("div", { class: "sc-sticky" });
  const pin = el("div", { class: "sc-pin" }, sticky);
  const dist = () => Math.max(0, track.scrollWidth - track.clientWidth);
  // the arrows move the page, which moves the row (one card per press)
  const step = (dir) => () => window.scrollBy({ top: dir * ((cards[0]?.getBoundingClientRect().width || 300) + 22), behavior: "smooth" });
  const paint = () => {
    const box = track.getBoundingClientRect(), mid = box.left + box.width / 2;
    let nearest = 0, best = Infinity;
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect(), off = (r.left + r.width / 2 - mid) / (box.width / 2); // -1 … 1 across the row
      const d = Math.min(1.4, Math.abs(off));
      c.style.setProperty("--sc-scale", (1 - d * 0.1).toFixed(3));
      c.style.setProperty("--sc-tilt", `${(-off * 9).toFixed(2)}deg`);
      c.style.setProperty("--sc-fade", (1 - Math.max(0, d - 0.55) * 0.6).toFixed(3));
      if (Math.abs(off) < best) { best = Math.abs(off); nearest = i; }
    });
    count.textContent = `${pad(nearest + 1)} / ${pad(cards.length)}`;
    bar.style.width = `${dist() > 0 ? Math.max(8, (track.scrollLeft / dist()) * 100) : 100}%`;
  };
  const sync = () => {
    if (!pin.isConnected) { removeEventListener("scroll", queue); removeEventListener("resize", layout); return; }
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const range = pin.offsetHeight - sticky.offsetHeight;
    const progress = range > 0 ? Math.min(1, Math.max(0, (top - pin.getBoundingClientRect().top) / range)) : 0;
    track.scrollLeft = progress * dist();
    paint();
  };
  let raf = 0;
  const queue = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); };
  // the pinned stretch is as long as the row is wide, so one pixel down moves the cards one pixel across
  const layout = () => { pin.style.height = `${sticky.offsetHeight + dist()}px`; queue(); };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", layout);
  requestAnimationFrame(() => requestAnimationFrame(layout));
  for (const img of track.querySelectorAll("img")) img.addEventListener("load", layout, { once: true });
  sticky.append(
    el("div", { class: "car-bar" }, el("span", { class: "tag" }, label, el("small", { class: "sc-hint" }, "  scroll down to move through them")),
      el("span", { class: "car-nav" }, count,
        el("button", { type: "button", class: "ghost round", onclick: step(-1), "aria-label": "Previous product" }, "←"),
        el("button", { type: "button", class: "ghost round", onclick: step(1), "aria-label": "Next product" }, "→"))),
    track, el("div", { class: "sc-progress", "aria-hidden": "true" }, bar));
  return el("div", { class: "sc" }, pin);
}

// The new-product form: grouped steps with guidance, a photo upload, unit suggestions and a live preview card.
// A stepped form in the product form's style: numbered boxes, chips for short choices, switches for yes/no and a live
// preview card beside it. Each field: { name, label, type, options, placeholder, hint, attrs, wide, multi, suggest }.
//   type: text | textarea | number | money | date | datetime-local | choice (chips) | select | tags (comma list with
//   suggestion chips) | switch | custom (field.build(form) returns the element and field.value(form) the value)
function stepForm({ steps, submit, note, preview, tips, onSubmit, cls = "" }) {
  const f = el("form", { class: "np sf " + cls, novalidate: true });
  const all = steps.flatMap((s) => s.fields);
  const label = (fd, extra) => el("span", { class: "np-label" }, fd.label, extra || null);
  const control = (fd) => {
    const a = { name: fd.name, placeholder: fd.placeholder, required: fd.required, ...(fd.attrs || {}) };
    switch (fd.type) {
      case "textarea": {
        const max = Number(a.maxlength || 2000), counter = el("small", { class: "np-count" }, `0 / ${max}`);
        const ta = el("textarea", { rows: "4", maxlength: String(max), ...a });
        ta.addEventListener("input", () => { counter.textContent = `${ta.value.length} / ${max}`; });
        return el("label", { class: "np-field" + (fd.wide ? " wide" : "") }, label(fd, counter), ta, fd.hint ? el("small", { class: "hint" }, fd.hint) : null);
      }
      case "money":
        return el("label", { class: "np-field np-price" }, label(fd),
          el("span", { class: "np-money" }, el("input", { type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "0", ...a }), el("i", {}, fd.unit || "AED")),
          fd.hint ? el("small", { class: "hint" }, fd.hint) : null);
      case "choice": {
        const hidden = el("input", { type: "hidden", name: fd.name, value: fd.value ?? "" });
        const chips = el("div", { class: "np-chips" }, fd.options.map((o) => {
          const [v, text] = Array.isArray(o) ? o : [o, words(o)];
          return el("button", { type: "button", class: "ghost np-chip", "data-v": v, onclick: () => {
            hidden.value = hidden.value === v && !fd.required ? "" : v; paint(); } }, text);
        }));
        return el("div", { class: "np-field" + (fd.wide ? " wide" : "") }, label(fd), chips, hidden, fd.hint ? el("small", { class: "hint" }, fd.hint) : null);
      }
      case "tags": {
        const input = el("input", { type: fd.strict ? "hidden" : "text", ...a });
        const chips = el("div", { class: "np-chips" }, (fd.suggest || []).map((o) => el("button", { type: "button", class: "ghost np-chip", "data-tag": o, onclick: () => {
          const now = input.value.split(",").map((x) => x.trim()).filter(Boolean);
          input.value = (now.includes(o) ? now.filter((x) => x !== o) : [...now, o]).join(", "); paint(); } }, words(o))));
        return el(fd.strict ? "div" : "label", { class: "np-field" + (fd.wide ? " wide" : "") }, label(fd), input, chips, el("small", { class: "hint" }, fd.hint || (fd.strict ? "Pick any that apply." : "Pick from the list or type your own, separated by commas.")));
      }
      case "switch":
        return el("label", { class: "np-switch" }, el("input", { type: "checkbox", name: fd.name, checked: !!fd.value }), el("span", { class: "np-knob", "aria-hidden": "true" }),
          el("span", {}, el("b", {}, fd.label), fd.hint ? el("small", {}, fd.hint) : null));
      case "select":
        return el("label", { class: "np-field" }, label(fd), el("select", { name: fd.name }, fd.options.map((o) => el("option", { value: o }, words(o) || "—"))));
      case "custom":
        return fd.build(f, () => paint());
      default:
        return el("label", { class: "np-field" + (fd.wide ? " wide" : "") }, label(fd),
          el("input", { type: fd.type || "text", step: fd.type === "number" ? "any" : undefined, ...a }), fd.hint ? el("small", { class: "hint" }, fd.hint) : null);
    }
  };
  const read = () => {
    const out = {};
    for (const fd of all) {
      if (fd.type === "custom") { const v = fd.value(f); if (v !== undefined) out[fd.name] = v; continue; }
      const input = f.elements[fd.name];
      if (fd.type === "switch") { out[fd.name] = input.checked; continue; }
      const v = (input.value || "").trim();
      if (v === "") continue;
      if (fd.type === "number" || fd.type === "money") out[fd.name] = Number(v);
      else if (fd.type === "tags") out[fd.name] = v.split(",").map((x) => x.trim()).filter(Boolean);
      else if (fd.type === "datetime-local") out[fd.name] = new Date(v).toISOString();
      else out[fd.name] = v;
    }
    return out;
  };
  const pv = el("div", { class: "sf-preview" });
  let ready = false; // custom fields can ask for a repaint while the form is still being built
  function paint() {
    if (!ready) return;
    for (const fd of all) {
      if (fd.type === "choice") for (const c of f.elements[fd.name].closest(".np-field").querySelectorAll("[data-v]"))
        c.classList.toggle("on", c.dataset.v === f.elements[fd.name].value);
      if (fd.type === "tags") { const now = f.elements[fd.name].value.split(",").map((x) => x.trim());
        for (const c of f.elements[fd.name].closest(".np-field").querySelectorAll("[data-tag]")) c.classList.toggle("on", now.includes(c.dataset.tag)); }
    }
    if (preview) pv.replaceChildren(preview(read()));
  }
  f.append(
    el("div", { class: "np-steps" }, steps.map((st, i) => {
      const rows = [], buf = [];
      const flush = () => { if (buf.length) rows.push(buf.length > 1 ? el("div", { class: "np-row" }, buf.splice(0)) : buf.pop()); };
      for (const fd of st.fields) { const c = control(fd); if (fd.half) { buf.push(c); if (buf.length === 2) flush(); } else { flush(); rows.push(c); } }
      flush();
      return el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, pad(i + 1)), st.title),
        st.lede ? el("p", { class: "np-lede" }, st.lede) : null, ...rows,
        i === steps.length - 1 ? el("div", { class: "np-submit" }, el("button", { type: "submit" }, submit), note ? el("small", { class: "muted" }, note) : null) : null);
    })),
    preview ? el("aside", { class: "np-preview" }, el("p", { class: "tag" }, "(how it will look)"), pv,
      tips ? el("ul", { class: "np-tips" }, tips.map((x) => el("li", {}, x))) : null) : null);
  f.addEventListener("input", paint);
  f.addEventListener("change", paint);
  f.addEventListener("submit", safe(async (e) => {
    e.preventDefault();
    const out = read();
    const missing = all.find((fd) => fd.required && (out[fd.name] === undefined || out[fd.name] === ""));
    if (missing) { flash(`Fill in "${missing.label}".`, true); f.elements[missing.name]?.focus?.(); return; }
    await onSubmit(out);
  }));
  ready = true;
  paint();
  return f;
}

// The card shown beside a step form: a picture, a tag line, a title, a line of text and a few facts.
function previewCard({ img, tag, title, text, facts = [] }) {
  const im = el("div", { class: "sf-img" }); im.style.backgroundImage = `url("${img}")`;
  return el("article", { class: "sf-card" }, im, el("div", { class: "sf-body" },
    tag ? el("p", { class: "tag" }, tag) : null, el("h3", {}, title), text ? el("p", { class: "sf-text" }, text) : null,
    facts.length ? el("dl", { class: "sf-facts" }, facts.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))) : null));
}

const AREAS = ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"];
// rough centre of each area, used when an event has no map pin
const AREA_CENTRE = { liwa: [23.13, 53.77], madinat_zayed: [23.68, 53.70], ghayathi: [23.84, 52.81], ruwais: [24.11, 52.73],
                      mirfa: [24.10, 53.44], sila: [24.05, 51.76], delma: [24.50, 52.31], other: [23.13, 53.77] };
const when = (v) => v ? new Date(v).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Not set";
const day = (v) => v ? new Date(v + "T00:00:00").toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "Not set";

function productForm(existing) {
  const f = el("form", { class: "np", novalidate: true });
  const field = (name, label, attrs = {}, hint) => {
    const input = el(attrs.tag || "input", { name, ...attrs, tag: undefined });
    return el("label", { class: "np-field" }, el("span", { class: "np-label" }, label), input, hint ? el("small", { class: "hint" }, hint) : null);
  };
  const UNITS = ["kg", "500 g", "box", "jar", "bottle", "piece", "bunch", "pack", "litre", "per person"];
  const unitChips = el("div", { class: "np-chips" }, UNITS.map((u) => el("button", { type: "button", class: "ghost np-chip", onclick: () => {
    f.elements.unit.value = u; paint(); } }, u)));
  const drop = el("div", { class: "np-drop empty", role: "button", tabindex: "0", "aria-label": "Upload a photo" },
    el("span", {}, el("b", {}, "Add a photo"), el("small", {}, "JPG, PNG or WebP. A clear, bright picture of the product on its own sells best.")));
  const file = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "hidden" });
  const image = el("input", { type: "hidden", name: "image_url" });
  const pickPhoto = () => file.click();
  drop.addEventListener("click", pickPhoto);
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickPhoto(); } });
  file.addEventListener("change", safe(async () => {
    if (!file.files[0]) return;
    drop.classList.add("busy");
    try { const up = await Liwa.upload("image", file.files[0]); image.value = up.url; flash("Photo uploaded"); }
    finally { drop.classList.remove("busy"); }
    paint();
  }));
  const counter = el("small", { class: "np-count" }, "0 / 2000");
  const stock = el("input", { type: "checkbox", name: "is_available", checked: true });

  // live preview
  const pvImg = el("img", { src: pic(existing), alt: "" });
  const pvName = el("h3", {}), pvDesc = el("p", { class: "pcard-desc" }), pvPrice = el("p", { class: "price" });
  const pvState = el("span", { class: "pcard-state" });
  const preview = el("article", { class: "pcard np-card" },
    el("div", { class: "pcard-img" }, pvImg, el("span", { class: "pcard-no" }, pad(existing + 1)), pvState),
    el("div", { class: "pcard-body" }, pvName, pvDesc, pvPrice));
  // the visitor app's shop card (photo tile, name, price / unit, Add)
  const FOOD = "/img/products/luqaimat-box.jpg";
  const scImg = el("img", { src: FOOD, alt: "" }), scName = el("strong", {}), scPrice = el("b", {});
  const shopCard = el("div", { class: "pg-wrap" }, el("div", { class: "pg" }, el("span", { class: "pg-pic" }, scImg), scName, scPrice,
    el("span", { class: "prod-add" }, "Add")));
  const paint = () => {
    const v = (k) => (f.elements[k].value || "").trim();
    scName.textContent = v("name_en") || v("name_ar") || "Your product's name";
    const pr = Number(v("price_aed"));
    scPrice.replaceChildren(`AED ${pr ? pr.toFixed(2) : "0.00"}`, v("unit") ? el("em", {}, " / " + v("unit")) : "");
    scImg.src = image.value || FOOD;
    shopCard.classList.toggle("off", !stock.checked);
    pvName.textContent = v("name_en") || v("name_ar") || "Your product's name";
    pvDesc.textContent = v("description_en") || "A line or two about it appears here.";
    const price = Number(v("price_aed"));
    pvPrice.replaceChildren(price ? fmt(price.toFixed(2)) : "0.00", el("small", {}, " AED" + (v("unit") ? " / " + v("unit") : "")));
    pvImg.src = image.value || pic(existing);
    drop.classList.toggle("empty", !image.value);
    drop.style.backgroundImage = image.value ? `url("${image.value}")` : "";
    pvState.textContent = stock.checked ? "in stock" : "paused";
    preview.classList.toggle("off", !stock.checked);
    counter.textContent = `${v("description_en").length} / 2000`;
    for (const c of unitChips.children) c.classList.toggle("on", c.textContent === v("unit"));
  };

  f.append(
    el("div", { class: "np-steps" },
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "01"), "What is it?"),
        el("p", { class: "np-lede" }, "Give it the name visitors would ask for. Add the Arabic name too if you have one: visitors can read either."),
        el("div", { class: "np-row" },
          field("name_en", "Name in English", { maxlength: "200", placeholder: "e.g. Khalas dates, premium" }),
          field("name_ar", "Name in Arabic", { maxlength: "200", dir: "rtl", placeholder: "مثال: تمر خلاص" })),
        el("label", { class: "np-field" }, el("span", { class: "np-label" }, "Description", counter),
          el("textarea", { name: "description_en", rows: "4", maxlength: "2000",
            placeholder: "What it is, how and where it's made or grown, what it tastes like, and why it's special to Liwa." }),
          el("small", { class: "hint" }, "Two or three sentences. Mention the season, the farm or the family recipe if there is one.")),
        field("description_ar", "Description in Arabic (optional)", { tag: "textarea", rows: "3", maxlength: "2000", dir: "rtl" })),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "02"), "Price and unit"),
        el("p", { class: "np-lede" }, "The price is for one unit, exactly as visitors will pay it."),
        el("div", { class: "np-row" },
          el("label", { class: "np-field np-price" }, el("span", { class: "np-label" }, "Price"),
            el("span", { class: "np-money" }, el("input", { name: "price_aed", type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "0.00", required: true }), el("i", {}, "AED"))),
          field("unit", "Sold by", { maxlength: "50", placeholder: "kg, box, jar…" }, "Pick one below or type your own.")),
        unitChips),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "03"), "Photo"),
        el("p", { class: "np-lede" }, "A photo helps visitors recognise it at your stall and order it again later. Without one, a picture of the region is shown."),
        drop, file, image),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "04"), "Availability"),
        el("label", { class: "np-switch" }, stock, el("span", { class: "np-knob", "aria-hidden": "true" }),
          el("span", {}, el("b", {}, "In stock now"), el("small", {}, "Visitors can order it straight away. Untick to add it paused and restock it later."))),
        el("div", { class: "np-submit" },
          el("button", { type: "submit" }, "Add product"),
          el("small", { class: "muted" }, "You can change the price, pause it or reorder it at any time.")))),
    el("aside", { class: "np-preview" }, el("p", { class: "tag" }, "(how visitors will see it in your shop)"), shopCard));

  f.addEventListener("input", paint);
  f.addEventListener("change", paint);
  f.addEventListener("submit", safe(async (e) => {
    e.preventDefault();
    const v = (k) => (f.elements[k].value || "").trim() || null;
    if (!v("name_en") && !v("name_ar")) { flash("Give the product a name (English or Arabic).", true); f.elements.name_en.focus(); return; }
    if (v("price_aed") === null || Number(v("price_aed")) < 0) { flash("Add a price in AED.", true); f.elements.price_aed.focus(); return; }
    await Liwa.post(`${B}/products`, { name_en: v("name_en"), name_ar: v("name_ar"), description_en: v("description_en"),
      description_ar: v("description_ar"), price_aed: v("price_aed"), unit: v("unit"), image_url: v("image_url"), is_available: stock.checked });
    flash("Product added"); go("products");
  }));
  paint();
  return f;
}

const CHART_COLORS = ["#ff8a5c", "#4f9cf9", "#3fbf7f", "#a77bf0", "#f2b91f", "#2bb3a6"];
function columns(rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el("div", { class: "cols" }, rows.map((r) => {
    const bar = el("i", {}); bar.style.height = `${Math.max(2, (r.value / max) * 100)}%`; bar.style.background = r.color;
    return el("div", { class: "col" }, el("b", {}, String(r.display ?? r.value)), el("span", { class: "col-track" }, bar), el("span", { class: "col-l" }, r.label));
  }));
}
function lineChart(rows, key, color, label) {
  const W = 600, H = 180, P = 24, vals = rows.map((r) => Number(r[key] || 0)), max = Math.max(1, ...vals);
  const x = (i) => P + (vals.length > 1 ? i * (W - 2 * P) / (vals.length - 1) : (W - 2 * P) / 2), y = (v) => H - P - (v / max) * (H - 2 * P);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "line-chart", role: "img", "aria-label": label });
  for (const g of [0, .5, 1]) svg.append(svgEl("line", { x1: P, x2: W - P, y1: y(max * g), y2: y(max * g), stroke: "rgba(20,17,14,.08)" }));
  if (vals.length) {
    const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    svg.append(svgEl("polygon", { points: `${x(0)},${H - P} ${pts} ${x(vals.length - 1)},${H - P}`, fill: color, opacity: .15 }),
               svgEl("polyline", { points: pts, fill: "none", stroke: color, "stroke-width": 3, "stroke-linejoin": "round" }));
    vals.forEach((v, i) => { const c = svgEl("circle", { cx: x(i), cy: y(v), r: 4, fill: color }); const t = svgEl("title", {}); t.textContent = `${rows[i].day}: ${v}`; c.append(t); svg.append(c); });
  }
  return svg;
}
function pieChart(rows) {
  const total = rows.reduce((t, r) => t + r.value, 0) || 1;
  const svg = svgEl("svg", { viewBox: "0 0 140 140", class: "donut", role: "img", "aria-label": rows.map((r) => `${r.label} ${r.value}`).join(", ") });
  let a = -Math.PI / 2;
  for (const r of rows) {
    if (!r.value) continue;
    const b = a + (r.value / total) * 2 * Math.PI, big = b - a > Math.PI ? 1 : 0;
    svg.append(r.value === total ? svgEl("circle", { cx: 70, cy: 70, r: 62, fill: r.color })
      : svgEl("path", { d: `M70 70 L${70 + 62 * Math.cos(a)} ${70 + 62 * Math.sin(a)} A62 62 0 ${big} 1 ${70 + 62 * Math.cos(b)} ${70 + 62 * Math.sin(b)}Z`, fill: r.color, stroke: "#fff", "stroke-width": 2 }));
    a = b;
  }
  return el("div", { class: "glance-body" }, el("div", { class: "donut-wrap" }, svg), el("ul", { class: "legend" }, rows.map((r) => {
    const sw = el("i", {}); sw.style.background = r.color; return el("li", {}, sw, el("span", {}, r.label), el("b", {}, String(r.display ?? r.value)));
  })));
}
function hbars(rows, unit = "") {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el("ul", { class: "hbars" }, rows.map((r) => {
    const fill = el("i", {}); fill.style.width = `${(r.value / max) * 100}%`; fill.style.background = r.color;
    return el("li", {}, el("span", { class: "hb-label" }, r.label), el("span", { class: "hb-track" }, fill), el("b", {}, `${r.display ?? r.value}${unit}`));
  }));
}
function donut(rows, centre) {
  const total = rows.reduce((t, r) => t + r.value, 0) || 1, R = 54, CIRC = 2 * Math.PI * R;
  const svg = svgEl("svg", { viewBox: "0 0 140 140", class: "donut", role: "img", "aria-label": rows.map((r) => `${r.label} ${r.value}`).join(", ") });
  svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: "rgba(20,17,14,.06)", "stroke-width": 18 }));
  let off = 0; const live = rows.filter((x) => x.value).length;
  for (const r of rows) {
    if (!r.value) continue;
    const len = (r.value / total) * CIRC;
    svg.append(svgEl("circle", { cx: 70, cy: 70, r: R, fill: "none", stroke: r.color, "stroke-width": 18,
      "stroke-dasharray": `${Math.max(0, len - (live > 1 ? 2 : 0))} ${CIRC}`, "stroke-dashoffset": -off, transform: "rotate(-90 70 70)" }));
    off += len;
  }
  const t1 = svgEl("text", { x: 70, y: 70, "text-anchor": "middle", class: "donut-n" }); t1.textContent = centre[0];
  const t2 = svgEl("text", { x: 70, y: 88, "text-anchor": "middle", class: "donut-l" }); t2.textContent = centre[1];
  svg.append(t1, t2);
  return el("div", { class: "donut-wrap" }, svg);
}

// ---- orders chart: one series (orders per day), bars with a hover tooltip and a table view ----
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function ordersChart(opts = {}) {
  let days = opts.days || 30;
  const wrap = el("section", { class: "chart" + (opts.compact ? " compact" : "") });
  const head = el("div", { class: "chart-head" });
  const tiles = el("div", { class: "chart-tiles" });
  const plot = el("div", { class: "chart-plot" });
  const tip = el("div", { class: "chart-tip hidden" });
  const tableBox = el("div", { class: "chart-table hidden" });
  let showTable = false;
  const ranges = el("div", { class: "seg" }, [14, 30, 90].map((n) =>
    el("button", { type: "button", class: "ghost" + (n === days ? " on" : ""), onclick: (e) => {
      days = n; ranges.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.currentTarget)); load(); } }, `${n} days`)));
  const tableBtn = el("button", { type: "button", class: "ghost", onclick: () => {
    showTable = !showTable; tableBox.classList.toggle("hidden", !showTable); plot.classList.toggle("hidden", showTable);
    tableBtn.textContent = showTable ? "Chart" : "Table"; } }, "Table");
  const pieBox = el("div", { class: "chart-pie hidden" });
  let showPie = !!opts.pie;
  const pieBtn = el("button", { type: "button", class: "ghost", onclick: () => {
    showPie = !showPie; pieBox.classList.toggle("hidden", !showPie); plot.classList.toggle("hidden", showPie || showTable);
    pieBtn.textContent = showPie ? "View as bars" : "View as pie chart"; } }, showPie ? "View as bars" : "View as pie chart");
  if (showPie) { pieBox.classList.remove("hidden"); plot.classList.add("hidden"); }
  head.append(el("div", {}, el("p", { class: "tag" }, "(orders coming in)"), el("h3", { class: "chart-title" }, "Orders per day")),
              el("div", { class: "chart-ctl" }, opts.orders ? null : ranges, opts.pie ? pieBtn : null, tableBtn));
  wrap.append(head, ...(opts.compact || opts.split ? [] : [tiles]), plot, pieBox, tableBox);
  wrap.tiles = tiles;                      // split layout: the caller places the summary tiles elsewhere

  let src = opts.orders || null, span = {};
  wrap.setOrders = (list, from, to) => { src = list; span = { from, to }; load(); };
  const load = safe(async () => {
    let to = new Date(), from = new Date(); from.setDate(to.getDate() - (days - 1));
    let byDay;
    if (src) {
      const ds = src.map((o) => new Date(o.created_at)).filter((d) => !isNaN(d));
      to = span.to ? new Date(span.to + "T00:00:00") : ds.length ? new Date(Math.max(...ds)) : new Date();
      from = span.from ? new Date(span.from + "T00:00:00") : ds.length ? new Date(Math.min(...ds)) : new Date(to);
      to.setHours(0, 0, 0, 0); from.setHours(0, 0, 0, 0);
      if ((to - from) / 864e5 < 6) from = new Date(to.getTime() - 6 * 864e5);
      byDay = {};
      for (const o of src) {
        const k = isoDay(new Date(o.created_at)), r = byDay[k] ||= { orders: 0, confirmed: 0, revenue_aed: 0 };
        r.orders++; if (o.status === "confirmed" || o.status === "fulfilled") { r.confirmed++; r.revenue_aed += Number(o.total_aed || 0); }
      }
      days = Math.round((to - from) / 864e5) + 1;
    } else {
      const st = await Liwa.get(`${B}/stats?from=${isoDay(from)}&to=${isoDay(to)}`);
      byDay = Object.fromEntries((st.orders_per_day || []).map((r) => [r.day, r]));
    }
    const data = [];
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      const r = byDay[isoDay(d)] || {};
      data.push({ date: new Date(d), orders: Number(r.orders || 0), confirmed: Number(r.confirmed || 0), revenue: Number(r.revenue_aed || 0) });
    }
    const total = data.reduce((t, x) => t + x.orders, 0), conf = data.reduce((t, x) => t + x.confirmed, 0);
    const rev = data.reduce((t, x) => t + x.revenue, 0), best = data.reduce((m, x) => (x.orders > m.orders ? x : m), data[0]);
    const fmtD = (d) => d.toLocaleDateString([], { day: "2-digit", month: "short" });
    tiles.replaceChildren(
      el("span", {}, el("b", { class: "red" }, String(total)), `orders · last ${days} days`),
      el("span", {}, el("b", {}, String(conf)), "confirmed or fulfilled"),
      el("span", {}, el("b", {}, rev.toLocaleString([], { maximumFractionDigits: 0 })), "AED confirmed revenue"),
      el("span", {}, el("b", {}, best && best.orders ? fmtD(best.date) : "—"), "busiest day"));

    // geometry
    const W = opts.split ? 620 : 1000, H = opts.compact ? 170 : opts.split ? 440 : 240, L = 34, R = 8, T = 14, Bm = 26;
    const max = Math.max(1, ...data.map((x) => x.orders));
    const step = Math.max(1, Math.ceil(max / 4)), top = step * Math.ceil(max / step);
    const y = (v) => T + (H - T - Bm) * (1 - v / top);
    const slot = (W - L - R) / data.length, bw = Math.max(2, slot - 2);   // 2px surface gap between bars
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img",
                               "aria-label": `Orders per day, last ${days} days: ${total} orders in total` });
    for (let v = 0; v <= top; v += step) {
      svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v ? "grid" : "base" }));
      const t = svgEl("text", { x: L - 8, y: y(v) + 4, class: "axis", "text-anchor": "end" }); t.textContent = v; svg.append(t);
    }
    const every = data.length > 45 ? 14 : data.length > 20 ? 7 : 2;
    data.forEach((x, i) => {
      const x0 = L + i * slot + 1, h = y(0) - y(x.orders);
      if (x.orders > 0) {
        const r = Math.min(4, bw / 2, h);                                   // 4px rounded data end, square at the baseline
        svg.append(svgEl("path", { class: "cbar" + (x === best ? " best" : ""),
          d: `M${x0} ${y(0)} V${y(x.orders) + r} Q${x0} ${y(x.orders)} ${x0 + r} ${y(x.orders)} H${x0 + bw - r} Q${x0 + bw} ${y(x.orders)} ${x0 + bw} ${y(x.orders) + r} V${y(0)} Z` }));
      }
      if ((i % every === 0 && data.length - 1 - i >= every / 2) || i === data.length - 1) {
        const t = svgEl("text", { x: x0 + bw / 2, y: H - 8, class: "axis", "text-anchor": "middle" }); t.textContent = fmtD(x.date); svg.append(t);
      }
      const hit = svgEl("rect", { x: L + i * slot, y: T, width: slot, height: H - T - Bm, class: "hit" });  // hit target bigger than the bar
      hit.addEventListener("mouseenter", () => {
                tip.replaceChildren(el("b", {}, x.date.toLocaleDateString([], { weekday: "short", day: "2-digit", month: "short" })),
          el("span", {}, `${x.orders} order${x.orders === 1 ? "" : "s"}`), el("span", {}, `${x.confirmed} confirmed · ${x.revenue.toLocaleString()} AED`));
        tip.classList.remove("hidden");
        const pr = plot.getBoundingClientRect(), hr = hit.getBoundingClientRect();
        tip.style.left = `${Math.min(hr.left - pr.left + hr.width / 2, pr.width - 90)}px`;
        tip.style.top = `${Math.max(0, (y(x.orders) / H) * pr.height - 70)}px`;
      });
      hit.addEventListener("mouseleave", () => tip.classList.add("hidden"));
      svg.append(hit);
    });
    plot.replaceChildren(svg, tip);
    tableBox.replaceChildren(table(data.filter((x) => x.orders).map((x) => ({ day: fmtD(x.date), orders: x.orders, confirmed: x.confirmed, revenue_aed: x.revenue.toFixed(2) }))));
    pieBox.replaceChildren(pieChart([{ label: "Confirmed", value: conf, color: CHART_COLORS[2] }, { label: "Not confirmed", value: Math.max(0, total - conf), color: CHART_COLORS[0] }]),
      el("p", { class: "rs-note" }, el("span", {}, "Orders: "), el("b", {}, String(total)), " · ", el("span", {}, "Revenue (AED): "), el("b", {}, rev.toLocaleString([], { maximumFractionDigits: 0 })),
        " · ", el("span", {}, "Busiest day: "), el("b", {}, best && best.orders ? fmtD(best.date) : "—")));
    if (!total) plot.append(el("p", { class: "chart-empty" }, `No orders in the last ${days} days yet.`));
  });
  load();
  return wrap;
}

// ---- student profile: a box that grows out of the clicked card into the middle of the screen ----
async function openStudent(id, fromEl, target) {
  const s = await Liwa.get(`${B}/students/${id}`);
  document.querySelector(".drawer")?.remove();
  const zoom = (panel, back) => {
    if (!fromEl || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    const a = fromEl.getBoundingClientRect(), b = panel.getBoundingClientRect();
    const start = `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    const frames = [{ transform: start, opacity: .4 }, { transform: "none", opacity: 1 }];
    return panel.animate(back ? frames.reverse() : frames, { duration: back ? 280 : 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  };
  const close = () => { d.classList.remove("in"); removeEventListener("keydown", esc);
    const an = zoom(d.querySelector(".drawer-panel"), true); if (an) an.finished.then(() => d.remove()); else setTimeout(() => d.remove(), 300); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", esc);
  const chips = (list) => el("div", { class: "chips" }, (list || []).map((x) => el("span", {}, words(x))));
  const stars = Number(s.rating_avg || 0);
  const avatar = el("div", { class: "dr-avatar" }, s.avatar_url ? null : (s.full_name || "?").charAt(0));
  if (s.avatar_url) avatar.style.backgroundImage = `url("${s.avatar_url}")`;
  const gigs = (await Liwa.get(`${B}/gigs`)).filter((g) => g.status === "open");
  const pickGig = el("select", {}, gigs.map((g) => el("option", { value: g.id }, g.title_en || g.title_ar)));
  const d = el("div", { class: "drawer stu-modal" },
    el("div", { class: "drawer-scrim", onclick: close }),
    el("aside", { class: "drawer-panel", role: "dialog", "aria-modal": "true", "aria-label": `Profile of ${s.full_name}` },
      el("button", { type: "button", class: "ghost round drawer-x", onclick: close, "aria-label": "Close" }, "×"),
      el("div", { class: "dr-head" }, avatar,
        el("div", {}, el("p", { class: "tag" }, `(${words(s.education_level)}${s.home_area ? " · " + words(s.home_area) : ""})`),
          el("h3", {}, s.full_name),
          el("p", { class: "dr-sub" }, [s.institution_name, s.grade_or_year].filter(Boolean).join(" · ") || "—"))),
      s.is_minor ? el("p", { class: "dr-minor" }, "Under 18: story sessions must be in a public place with a supervising adult.") : null,
      el("div", { class: "dr-rating" }, el("b", {}, stars.toFixed(1)),
        el("span", { class: "stars" }, "★★★★★".slice(0, Math.round(stars)), el("i", {}, "★★★★★".slice(Math.round(stars)))),
        el("small", {}, `${s.rating_count} rating${s.rating_count === 1 ? "" : "s"}`)),
      (s.endorsements || []).map((e) => el("blockquote", { class: "dr-endorse" }, `“${e.note}”`,
        el("small", {}, `${e.ambassador_first_name}, Youth Ambassador for ${words(e.area)}`))),
      s.bio_en ? el("p", { class: "dr-bio" }, s.bio_en) : null,
      el("p", { class: "dr-label" }, "Skills"), chips(s.skills),
      el("p", { class: "dr-label" }, "Platforms"), chips(s.platforms),
      s.languages && s.languages.length ? [el("p", { class: "dr-label" }, "Languages"), chips(s.languages)] : null,
      el("p", { class: "dr-label" }, "Portfolio"),
      s.portfolio.length ? el("div", { class: "dr-port" }, s.portfolio.map((p2, i) => {
        const a = el("a", { href: p2.url, target: "_blank", rel: "noopener noreferrer", class: "dr-work" },
          el("span", { class: "dr-thumb" }), el("span", {}, p2.title || p2.url, el("small", {}, words(p2.platform) || "link")));
        a.firstChild.style.backgroundImage = `url("${p2.thumbnail_url || pic(i + 1)}")`;
        return a;
      })) : el("p", { class: "muted" }, "No portfolio items yet."),
      el("div", { class: "dr-invite" },
        el("p", { class: "dr-label" }, "Invite to a gig"),
        gigs.length ? el("div", { class: "row-actions" }, pickGig, button("Send invite", async () => {
          await Liwa.post(`${B}/gigs/${pickGig.value}/invite`, { student_id: s.id }); flash(`Invited ${s.full_name}`); }))
          : el("p", { class: "muted" }, "Open a gig first to invite students."))));
  if (target) {                                   // side-pane mode: show the profile beside the grid
    const panel = d.querySelector(".drawer-panel"); panel.querySelector(".drawer-x").remove();
    target.replaceChildren(...panel.childNodes); removeEventListener("keydown", esc);
    if (fromEl) target.style.setProperty("--pastel", getComputedStyle(fromEl).getPropertyValue("--pastel"));
    target.scrollTop = 0; return;
  }
  if (fromEl) d.querySelector(".drawer-panel").style.setProperty("--pastel", getComputedStyle(fromEl).getPropertyValue("--pastel"));
  document.body.append(d);
  d.classList.add("in");
  zoom(d.querySelector(".drawer-panel"));
  d.querySelector(".drawer-x").focus({ preventScroll: true });
}
const studentLink = (id, name) => id ? el("button", { type: "button", class: "name-link", onclick: safe((e) => openStudent(id, e.currentTarget.closest(".card") || e.currentTarget)) }, name, el("span", {}, "→")) : name;

const views = {
  async home() {
    const [p, stall] = await Promise.all([Liwa.get(`${B}/profile`), views.stall().catch(() => null)]);
    const CATS = ["farm", "date_grower", "food", "crafts", "family_business", "tour_guide", "experience", "other"];
    const AREAS = ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"];
    // The profile card: read-only boxes; one Edit button turns every box into an input, one Save sends them all.
    const FIELDS = [["name_en", "Business name", { wide: true }], ["story_en", "Your story", { wide: true, area: true }],
      ["category", "Category", { select: CATS }], ["area", "Area", { select: AREAS }], ["address_text", "Address"],
      ["welcomes_visitors", "Visitors", { bool: true }], ["whatsapp_number", "WhatsApp"], ["instagram_url", "Instagram"],
      ["tiktok_url", "TikTok"], ["snapchat_url", "Snapchat"]];
    const shown = (o, v) => o.bool ? (v ? "Welcome to drop in" : "By arrangement") : o.select ? words(v) : v;
    const grid = el("div", { class: "pf-boxes" });
    const card = el("div", { class: "pf-grid" });
    const view = () => {
      const v = (k) => { const o = (FIELDS.find((x) => x[0] === k) || [])[2] || {}; return p[k] || o.bool ? shown(o, p[k]) : ""; };
      card.replaceChildren(holoCard({ title: p.name_en || "Your business", line: p.story_en || "", initial: (p.name_en || "?").charAt(0),
        rows: [["Category", v("category")], ["Area", v("area")], ["Address", v("address_text")], ["Visitors", v("welcomes_visitors")],
               ["WhatsApp", v("whatsapp_number")], ["Instagram", (p.instagram_url || "").replace(/^https?:\/\/(www\.)?/, "")],
               ["TikTok", (p.tiktok_url || "").replace(/^https?:\/\/(www\.)?/, "")], ["Snapchat", (p.snapchat_url || "").replace(/^https?:\/\/(www\.)?/, "")]] }),
        el("div", { class: "pf-head holo-actions" }, button("Edit profile", edit)));
      card.classList.add("pf-holo");
    };
    const edit = () => {
      const inputs = {};
      grid.replaceChildren(...FIELDS.map(([k, label, o = {}]) => {
        const i = inputs[k] = o.select ? el("select", {}, o.select.map((v) => el("option", { value: v, selected: v === p[k] }, words(v))))
          : o.bool ? el("select", {}, el("option", { value: "1", selected: !!p[k] }, "Welcome to drop in"), el("option", { value: "", selected: !p[k] }, "By arrangement"))
          : o.area ? el("textarea", { rows: 3 }, p[k] || "") : el("input", { value: p[k] || "" });
        return el("label", { class: "pf-box" + (o.wide ? " wide" : "") }, el("span", { class: "pf-k" }, label), i);
      }));
      const save = safe(async () => {
        const d = {};
        for (const [k, , o = {}] of FIELDS) { const v = o.bool ? !!inputs[k].value : inputs[k].value.trim(); d[k] = v === "" ? null : v; }
        await Liwa.put(`${B}/profile`, d); Object.assign(p, d); title.textContent = p.name_en || "Your business"; flash("Saved"); view();
      });
      card.classList.remove("pf-holo");
      card.replaceChildren(el("div", { class: "pf-head" }, el("h3", {}, "Your profile"),
        el("div", { class: "pf-acts" }, button("Save", save), button("Cancel", view, "ghost"))), grid);
    };
    const title = el("h2", { class: "display" }, p.name_en || "Your business");
    view();
    return el("div", { class: "home home-split" },
      el("div", { class: "home-name" },
        el("p", { class: "tag" }, `(${words(p.category) || "business"} · ${words(p.area) || "al dhafra"})`), title,
        card),
      stall ? el("div", { class: "home-stall" }, stall) : null);
  },

  // The at-a-glance figures, orders chart and coming-up list (shown at the top of Overview).
  async glance() {
    const [products, orders, events, gigs] = await Promise.all([
      Liwa.get(`${B}/products`), Liwa.get(`${B}/orders?page_size=100`), Liwa.get(`${B}/events`), Liwa.get(`${B}/gigs`)]);
    const now = new Date();
    const upcoming = events.filter((e) => e.starts_at && new Date(e.starts_at) >= now).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const pending = orders.items.filter((o) => o.status === "pending").length;
    const rows = [
      { label: "Orders waiting", value: pending, color: CHART_COLORS[0], key: "orders" },
      { label: "Products in stock", value: products.filter((r) => r.is_available).length, color: CHART_COLORS[1], key: "products" },
      { label: "Upcoming events", value: upcoming.length, color: CHART_COLORS[2], key: "events" },
      { label: "Open gigs", value: gigs.filter((g) => g.status === "open").length, color: CHART_COLORS[3], key: "gigs" }];
    return [
      el("section", { class: "chart glance" }, el("div", { class: "chart-head" }, el("div", {}, el("p", { class: "tag" }, "(right now)"), el("h3", { class: "chart-title" }, "Your business at a glance"))),
        el("div", { class: "glance-body" }, donut(rows, [String(rows.reduce((t, r) => t + r.value, 0)), "open items"]), hbars(rows)),
        el("div", { class: "glance-links" }, rows.map((r) => button(`${r.label} →`, () => openPage(r.key), "ghost")))),
      ordersChart({ compact: true, days: 30 })];
  },

  async profile() {
    const p = await Liwa.get(`${B}/profile`);
    const fields = [
      ["name_en", "Business name"],
      ["category", "Category", "select", ["farm", "date_grower", "food", "crafts", "family_business", "tour_guide", "experience", "other"]],
      ["area", "Area", "select", ["", "liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"]],
      ["story_en", "Your story", "textarea"], ["address_text", "Street address"],
      ["lat", "Latitude", "number"], ["lng", "Longitude", "number"],
      ["opening_hours", "Opening hours", "textarea"], ["welcomes_visitors", "Visitors can drop in", "checkbox"],
      ["whatsapp_number", "WhatsApp number"], ["instagram_url", "Instagram"], ["tiktok_url", "TikTok"], ["snapchat_url", "Snapchat"],
      ["logo_url", "Logo"], ["cover_url", "Cover image"],
    ];
    const f = form(fields, "Save changes", async (d) => {
      if (d.opening_hours) d.opening_hours = d.opening_hours.trim() === "by_appointment" ? "by_appointment" : JSON.parse(d.opening_hours);
      await Liwa.put(`${B}/profile`, d); flash("Saved"); go("profile");
    });
    for (const [name, , type] of fields) {
      const v = p[name];
      if (type === "checkbox") f.elements[name].checked = !!v;
      else if (v !== null && v !== undefined) f.elements[name].value = typeof v === "object" ? JSON.stringify(v) : v;
    }
    const lab = (name) => f.elements[name].closest("label, .label-like");
    { const l = f.elements.opening_hours.closest("label"), d = el("div", { class: "label-like" }); d.append(...l.childNodes); l.replaceWith(d); }
    const hint = (name, text) => lab(name).append(el("small", { class: "hint" }, text));
    f.elements.whatsapp_number.placeholder = "+9715…"; f.elements.instagram_url.placeholder = "https://instagram.com/…";
    f.elements.tiktok_url.placeholder = "https://tiktok.com/@…"; f.elements.snapchat_url.placeholder = "https://snapchat.com/add/…";
    f.elements.story_en.rows = 5;
    hint("story_en", "Two or three sentences. This is the first thing visitors read.");
    hint("lat", "Tip: in Google Maps, right-click your gate and copy the numbers.");

    // image fields: preview + one-click upload that fills the field
    for (const name of ["logo_url", "cover_url"]) {
      const input = f.elements[name], l = lab(name);
      const preview = el("div", { class: "img-drop" + (name === "logo_url" ? " logo" : "") });
      const paint = () => { preview.style.backgroundImage = input.value ? `url("${input.value}")` : ""; preview.classList.toggle("empty", !input.value); };
      const file = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "hidden" });
      file.addEventListener("change", safe(async () => {
        if (!file.files[0]) return;
        const up = await Liwa.upload("image", file.files[0]); input.value = up.url; paint(); flash("Uploaded. Press Save changes to keep it.");
      }));
      preview.append(el("span", {}, "Click to upload"));
      preview.addEventListener("click", () => file.click());
      input.addEventListener("input", paint); input.placeholder = "Click the box to upload an image";
      l.prepend(preview); l.append(file); l.classList.add("img-field"); paint();
    }

    // opening hours: a weekly picker that writes the JSON the server expects into the (hidden) field
    const hoursBox = f.elements.opening_hours; hoursBox.classList.add("hidden");
    const DAYS = [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]];
    const cur = p.opening_hours && typeof p.opening_hours === "object" ? p.opening_hours : {};
    const appt = el("input", { type: "checkbox" }); appt.checked = p.opening_hours === "by_appointment";
    const rows = DAYS.map(([k, label]) => {
      const slots = cur[k] || [];
      const on = el("input", { type: "checkbox" }); on.checked = slots.length > 0;
      const t = (v) => el("input", { type: "time", value: v || "" });
      const o1 = t(slots[0] && slots[0].open || "09:00"), c1 = t(slots[0] && slots[0].close || "17:00");
      const o2 = t(slots[1] && slots[1].open), c2 = t(slots[1] && slots[1].close);
      const row = el("div", { class: "day" + (on.checked ? "" : " closed") }, el("label", { class: "day-name" }, on, label),
        el("span", { class: "slot" }, o1, "–", c1), el("span", { class: "slot two" }, o2, "–", c2), el("span", { class: "closed-word" }, "closed"));
      return { k, on, row, ranges: [[o1, c1], [o2, c2]] };
    });
    const sync = () => {
      for (const r of rows) r.row.classList.toggle("closed", !r.on.checked);
      week.classList.toggle("appt", appt.checked);
      if (appt.checked) { hoursBox.value = "by_appointment"; return; }
      const out = {};
      for (const r of rows) if (r.on.checked) out[r.k] = r.ranges.filter(([o, c]) => o.value && c.value).map(([o, c]) => ({ open: o.value, close: c.value }));
      hoursBox.value = Object.keys(out).length ? JSON.stringify(out) : "";
    };
    const week = el("div", { class: "week" }, rows.map((r) => r.row));
    week.addEventListener("input", sync); appt.addEventListener("change", sync);
    lab("opening_hours").append(el("label", { class: "appt-toggle" }, appt, "By appointment only"), week,
      el("small", { class: "hint" }, "Tick the days you open. Add a second time range for a lunch break."));
    sync();

    // arrange the fields into titled groups
    const group = (no, title, sub, names, cls) => el("fieldset", { class: "fgroup " + (cls || "") },
      el("div", { class: "fgroup-head" }, el("span", { class: "fno" }, no), el("h3", {}, title), el("p", {}, sub)),
      el("div", { class: "fgroup-body" }, names.map(lab)));
    const submit = f.querySelector("button[type=submit]");
    f.classList.add("profile-form");
    f.replaceChildren(
      group("01", "Identity", "How your business appears everywhere.", ["name_en", "category", "area"]),
      group("02", "Story", "Tell visitors who you are.", ["story_en"], "wide"),
      group("03", "Images", "Your logo and a wide cover photo.", ["logo_url", "cover_url"], "imgs"),
      group("04", "Visiting", "When people can come by.", ["opening_hours", "welcomes_visitors"], "wide"),
      group("05", "Find us", "Where you are on the map.", ["address_text", "lat", "lng"]),
      group("06", "Socials", "Where people can follow and message you.", ["whatsapp_number", "instagram_url", "tiktok_url", "snapchat_url"]),
      el("div", { class: "save-bar" }, el("span", {}, el("i", {}), `Status: ${p.status}`), submit));

    return el("div", {}, el("h2", {}, "Edit your profile"), f);
  },

  async products() {
    const PHOTOS = ["balaleet", "birdwatching-morning", "camel-milk-1l", "camel-milk-chocolate", "camel-milk-soap", "chebab-pancakes-x6", "date-maamoul-x12", "date-paste", "date-syrup", "dhow-model-making", "farm-eggs-x30", "fresh-herbs-bundle", "fresh-rutab-500g", "goat-cheese", "harees-family-pot", "honey-comb", "khalas-dates-1kg", "laban", "lulu-dates-1kg", "luqaimat-box", "mini-loom-kit", "palm-frond-basket", "pearl-diving-story-session", "pearl-opening", "photography-trip", "pottery-class", "private-family-tour", "regag-bread-x5", "sadu-coaster-set", "sadu-weaving-class", "saffron-tea-mix", "salt-flats-tour", "samar-honey-250g", "seasonal-vegetable-box", "sidr-honey-500g", "stuffed-dates-gift-box", "sunrise-dune-walk", "water-jug-jahla", "woven-wall-hanging", "zaatar-manakish"];
    // match a product to a photo in /img/products by the words in its name
    const slug = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const photoFor = (r) => {
      const n = slug(r.name_en); let best = null, score = 0;
      for (const p of PHOTOS) { const w = p.split("-").filter((x) => x.length > 2 && !/^x?\d+(g|kg|l)?$/.test(x)); const hit = w.filter((x) => n.includes(x)).length / (w.length || 1); if (hit > score) { score = hit; best = p; } }
      return score >= .5 ? `/img/products/${best}.jpg` : null;
    };
    const rows = await Liwa.get(`${B}/products`);
    const move = (i, dir) => async () => {
      const ids = rows.map((r) => r.id); const j = i + dir; if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; await Liwa.post(`${B}/products/reorder`, { ids }); go("products");
    };
    const card = (r, i) => el("article", { class: "pcard" + (r.is_available ? "" : " off") },
      el("div", { class: "pcard-img" }, el("img", { src: photoFor(r) || r.image_url || pic(i), alt: "", loading: "lazy", draggable: "false" }),
        el("span", { class: "pcard-no" }, pad(i + 1)), el("span", { class: "pcard-state" }, r.is_available ? "in stock" : "paused")),
      el("div", { class: "pcard-body" },
        el("h3", {}, r.name_en || r.name_ar),
        r.description_en ? el("p", { class: "pcard-desc" }, r.description_en) : null,
        el("p", { class: "price" }, fmt(r.price_aed), el("small", {}, " AED" + (r.unit ? " / " + r.unit : ""))),
        el("div", { class: "pcard-actions" },
          button("←", move(i, -1), "ghost round"), button("→", move(i, 1), "ghost round"),
          button(r.is_available ? "Pause" : "Restock", async () => {
            await Liwa.patch(`${B}/products/${r.id}`, { is_available: !r.is_available }); go("products"); }, "ghost"),
          button("Price", async () => { await Liwa.patch(`${B}/products/${r.id}`, { price_aed: Number(ask("New price", r.price_aed)) }); go("products"); }, "ghost"),
          button("Delete", async () => { await Liwa.del(`${B}/products/${r.id}`); go("products"); }, "ghost danger"))));
    const inStock = rows.filter((r) => r.is_available).length;
    return el("div", {}, el("h2", {}, "Products"),
      rows.length ? el("div", { class: "prod-split" }, statRow([{ value: pad(rows.length), label: "Products", accent: true }, { value: pad(inStock), label: "In stock" },
        { value: pad(rows.length - inStock), label: "Paused" }]), el("div", { class: "pgrid" }, rows.map(card))) : el("p", { class: "muted" }, "No products yet. Add your first one below."),
      el("h2", {}, "New product"),
      productForm(rows.length));
  },

  async orders() {
    const page = await Liwa.get(`${B}/orders?page_size=100`);
    const act = (r, status) => button(status, async () => { await Liwa.patch(`${B}/orders/${r.id}`, { status }); go("orders"); });
    // Split page: filters, numbers and the order list on the left; the graph (bars or pie) on the right follows the filters.
    const all = page.items;
    const chart = ordersChart({ split: true, pie: true, orders: all });
    chart.tiles.classList.add("split");
    const channels = [...new Set(all.map((o) => o.channel).filter(Boolean))];
    const f = {
      from: el("input", { type: "date" }), to: el("input", { type: "date" }),
      min: el("input", { type: "number", min: 0, placeholder: "Min AED" }), max: el("input", { type: "number", min: 0, placeholder: "Max AED" }),
      channel: el("select", {}, el("option", { value: "" }, "All channels"), channels.map((c) => el("option", { value: c }, words(c)))),
    };
    const field = (label, ...kids) => el("label", { class: "of-f" }, el("span", {}, label), el("span", { class: "of-in" }, ...kids));
    const tableBox = el("div", { class: "orders-table" });
    const count = el("p", { class: "muted of-count" });
    const apply = () => {
      const rows = all.filter((o) => {
        const d = new Date(o.created_at), day = isoDay(d), amt = Number(o.total_aed || 0);
        return (!f.from.value || day >= f.from.value) && (!f.to.value || day <= f.to.value)
          && (f.min.value === "" || amt >= Number(f.min.value)) && (f.max.value === "" || amt <= Number(f.max.value))
          && (!f.channel.value || o.channel === f.channel.value);
      });
      count.textContent = `${rows.length} of ${all.length} orders`;
      const t = table(rows, ["reference", "created_at", "customer_name", "customer_phone", "total_aed", "channel", "status", "creator_code_id"], (r) =>
        r.status === "pending" ? [act(r, "confirmed"), act(r, "cancelled")]
          : r.status === "confirmed" ? [act(r, "fulfilled"), act(r, "cancelled")] : []);
      tableBox.replaceChildren(t); polish(tableBox);
      // keep the table narrow: short creator-code ids (full id on hover)
      for (const td of tableBox.querySelectorAll("td")) if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(td.textContent.trim())) { td.title = td.textContent.trim(); td.textContent = td.title.slice(0, 8); }
      chart.setOrders(rows, f.from.value, f.to.value);
    };
    Object.values(f).forEach((i) => i.addEventListener("input", apply));
    const clear = button("Clear", () => { Object.values(f).forEach((i) => { i.value = ""; }); apply(); }, "ghost");
    const filters = el("div", { class: "orders-filter" },
      field("Date", f.from, el("i", {}, "to"), f.to),
      field("Amount (AED)", f.min, el("i", {}, "to"), f.max), field("Channel", f.channel), clear);
    const left = el("div", { class: "orders-info" }, chart.tiles, el("h2", {}, "Orders"), filters, count, tableBox);
    apply();
    return el("div", { class: "orders-split" }, left, el("div", { class: "orders-graph" }, chart));
  },

  async stall() {
    const stalls = await Liwa.get(`${B}/stalls`);
    const active = stalls.find((x) => x.is_active);
    let garden = null;
    if (active) {
      const box = el("div", { class: "garden" });
      garden = el("section", { class: "garden-wrap garden-only" }, box);
      mountGarden(box, active);
    }
    // With an active stall the page is just the garden QR: no stall table, no extra boxes.
    if (garden) return garden;
    return el("div", {}, el("h2", {}, "Register for the current festival"),
      form([["stall_label", "Stall label (e.g. A-12)"]], "Register stall", async (d) => {
        await Liwa.post(`${B}/stalls`, d); go("home"); }));
  },

  async gigs() {
    const gigs = await Liwa.get(`${B}/gigs`);
    // every gig's applicants, shown on its card (no extra click)
    const apps = await Promise.all(gigs.map((g) => Liwa.get(`${B}/gigs/${g.id}/applications`).catch(() => [])));
    const DELIV = { reel: "reel", post: "post", story: "story", video: "video", photo_set: "photo set", article: "article", other: "other" };
    const delivText = (ds) => (ds || []).map((d) => `${d.count} ${DELIV[d.type] || words(d.type)}${d.count > 1 ? "s" : ""} on ${words(d.platform)}`).join(" · ");
    const applicant = (g, a) => el("li", { class: "gg-app" },
      el("span", { class: "gg-av" }, (a.student.full_name || "?").charAt(0)),
      el("span", { class: "gg-who" }, studentLink(a.student.id || a.student_id, a.student.full_name),
        el("small", {}, [a.initiated_by === "business" ? "you invited them" : "applied", a.student.is_minor ? "under 18" : null].filter(Boolean).join(" · ")),
        (a.student.skills || []).length ? el("span", { class: "chips" }, a.student.skills.slice(0, 3).map((x) => el("span", {}, words(x)))) : null,
        a.message ? el("q", {}, a.message) : null),
      el("span", { class: "gg-act" }, el("span", { class: "t-chip " + ({ accepted: "good", pending: "wait" }[a.status] || "bad") }, words(a.status)),
        a.status === "pending" && a.initiated_by === "student" ? [
          button("Accept", async () => { await Liwa.patch(`${B}/applications/${a.id}`, { status: "accepted" }); flash("Accepted: collaboration started"); go("gigs"); }),
          button("Reject", async () => { await Liwa.patch(`${B}/applications/${a.id}`, { status: "rejected" }); go("gigs"); }, "ghost danger")] : null));
    const card = (g, i) => {
      const list = apps[i] || [];
      const im = el("div", { class: "gg-img" }, el("span", { class: "t-chip " + ({ open: "good", completed: "good", draft: "wait", filled: "wait" }[g.status] || "bad") }, words(g.status)));
      im.style.backgroundImage = `url("${realPic(g.title_en, i)}")`;
      return el("article", { class: "gg" }, im,
        el("div", { class: "gg-body" },
          el("p", { class: "tag" }, `(gig ${pad(i + 1)})`),
          el("h3", {}, g.title_en || g.title_ar),
          g.brief_en ? el("p", { class: "gg-brief" }, g.brief_en) : null,
          el("dl", { class: "gg-facts" },
            el("div", {}, el("dt", {}, "Fee"), el("dd", {}, `${fmt(g.fee_aed)} AED`)),
            el("div", {}, el("dt", {}, "Commission"), el("dd", {}, `${fmt(g.commission_percent)}%`)),
            el("div", {}, el("dt", {}, "Deadline"), el("dd", {}, g.deadline ? when(g.deadline) : "Open")),
            el("div", {}, el("dt", {}, "Story session"), el("dd", {}, g.requires_story_session ? "Yes" : "No"))),
          el("p", { class: "gg-deliv" }, el("b", {}, "To deliver: "), delivText(g.deliverables) || "—"),
          (g.skills_needed || []).length ? el("span", { class: "chips" }, g.skills_needed.map((x) => el("span", {}, words(x)))) : null,
          el("div", { class: "row-actions" },
            g.status === "draft" ? button("Open it to students", async () => { await Liwa.post(`${B}/gigs/${g.id}/open`); go("gigs"); }) : null,
            g.status === "open" ? button("Invite a student", async () => {
              await Liwa.post(`${B}/gigs/${g.id}/invite`, { student_id: ask("Student id (see the Students tab)") }); flash("Invited"); go("gigs"); }, "ghost") : null,
            ["draft", "open", "filled"].includes(g.status) ? button("Cancel gig", async () => { await Liwa.post(`${B}/gigs/${g.id}/cancel`); go("gigs"); }, "ghost danger") : null)),
        el("div", { class: "gg-apps" },
          el("h4", {}, "Applicants ", el("span", { class: "dz-count" }, String(list.length))),
          list.length ? el("ul", {}, list.map((a) => applicant(g, a)))
            : el("p", { class: "muted" }, g.status === "draft" ? "Open the gig to let students apply." : "No one has applied yet.")));
    };
    const open = gigs.filter((g) => g.status === "open").length;
    const waiting = apps.flat().filter((a) => a.status === "pending" && a.initiated_by === "student").length;
    const deliverables = {
      name: "deliverables", label: "Deliverables", type: "custom",
      build: (f, repaint) => {
        const rows = el("div", { class: "dl-rows" });
        const add = (d = { count: 1, type: "reel", platform: "instagram" }) => {
          const r = el("div", { class: "dl-row" },
            el("input", { type: "number", min: "1", max: "20", value: d.count, class: "dl-count", "aria-label": "How many" }),
            el("select", { class: "dl-type", "aria-label": "What" }, Object.entries(DELIV).map(([v, t]) => el("option", { value: v, selected: v === d.type }, t))),
            el("span", { class: "dl-on" }, "on"),
            el("select", { class: "dl-platform", "aria-label": "Platform" }, ["instagram", "tiktok", "snapchat", "youtube", "x"].map((v) => el("option", { value: v, selected: v === d.platform }, v === "x" ? "X" : v.charAt(0).toUpperCase() + v.slice(1)))),
            el("button", { type: "button", class: "ghost round", "aria-label": "Remove", onclick: () => { if (rows.children.length > 1) { r.remove(); repaint(); } } }, "×"));
          rows.append(r); repaint();
        };
        add();
        return el("div", { class: "np-field" }, el("span", { class: "np-label" }, "What the creator will post"), rows,
          el("button", { type: "button", class: "ghost dl-add", onclick: () => add({ count: 1, type: "post", platform: "instagram" }) }, "+ Add another"),
          el("small", { class: "hint" }, "For example: 2 reels on Instagram and 1 video on TikTok."));
      },
      value: (f) => [...f.querySelectorAll(".dl-row")].map((r) => ({ count: Number(r.querySelector(".dl-count").value) || 1,
        type: r.querySelector(".dl-type").value, platform: r.querySelector(".dl-platform").value })),
    };
    return el("div", {}, el("h2", {}, "Gigs"),
      statRow([{ value: pad(gigs.length), label: "Gigs", accent: true }, { value: pad(open), label: "Open to students", tone: "green" },
               { value: pad(waiting), label: "Applicants to answer", tone: "purple" }]),
      gigs.length ? el("div", { class: "gg-list" }, gigs.map(card)) : el("p", { class: "muted" }, "No gigs yet. Create your first one below."),
      el("h2", {}, "New gig"),
      stepForm({
        submit: "Create draft", note: "It stays a draft until you open it to students.",
        steps: [
          { title: "What do you need?", lede: "Young creators read this first. Say what you want made and why it matters to your business.", fields: [
            { name: "title_en", label: "Title", placeholder: "e.g. Harvest-day reel for our date farm", required: true, attrs: { maxlength: "200" } },
            { name: "brief_en", label: "Brief", type: "textarea", required: true, attrs: { maxlength: "5000" },
              placeholder: "What to film or write, the story to tell, what to show, and anything to avoid.",
              hint: "Mention the place, the people and the heritage behind it." }] },
          { title: "What to deliver", lede: "List each piece and where it will be posted.", fields: [
            deliverables,
            { name: "skills_needed", label: "Skills needed", type: "tags", strict: true, suggest: ["video", "photography", "editing", "design", "copywriting_en", "copywriting_ar", "voiceover"] }] },
          { title: "Pay and timing", lede: "The fee is paid for the finished work. Commission is the share of sales made with the creator's code.", fields: [
            { name: "fee_aed", label: "Fee", type: "money", half: true, hint: "Paid when you approve the work." },
            { name: "commission_percent", label: "Commission", type: "money", unit: "%", half: true, hint: "Of sales through their creator code." },
            { name: "deadline", label: "Deadline", type: "datetime-local", hint: "Leave empty if there's no fixed date." }] },
          { title: "Story session", fields: [
            { name: "requires_story_session", label: "Meet the creator first", type: "switch", value: true,
              hint: "A short session where you tell the creator the story behind your business. Under 18, it happens in public with a supervisor." }] },
        ],
        preview: (v) => previewCard({ img: realPic(v.title_en, 0), tag: "(new gig · draft)", title: v.title_en || "Your gig's title",
          text: v.brief_en || "The brief appears here.",
          facts: [["Fee", `${fmt(v.fee_aed || 0)} AED`], ["Commission", `${fmt(v.commission_percent || 0)}%`], ["Deadline", v.deadline ? when(v.deadline) : "Open"],
                  ["Deliver", delivText(v.deliverables) || "—"]] }),
        onSubmit: async (d) => { await Liwa.post(`${B}/gigs`, d); flash("Gig saved as a draft"); go("gigs"); },
      }));
  },

  async students(query = "") {
    const page = await Liwa.get(`${B}/students?page_size=100${query}`);
    const pane = el("aside", { class: "stu-pane" }, el("p", { class: "muted" }, "Pick a creator to see their profile here."));
    let grid;
    grid = page.items.length ? el("div", { class: "stu-grid" }, page.items.map((st, i) => {
      const av = el("span", { class: "stu-av" }, st.avatar_url ? "" : (st.full_name || "?").charAt(0));
      if (st.avatar_url) av.style.backgroundImage = `url("${st.avatar_url}")`;
      return el("button", { type: "button", class: "stu-card", onclick: safe((e) => {
        grid.querySelectorAll(".stu-card.on").forEach((c) => c.classList.remove("on")); e.currentTarget.classList.add("on");
        return openStudent(st.id, e.currentTarget, pane); }) },
        av, el("span", { class: "stu-main" }, el("b", {}, st.full_name),
          el("small", {}, [words(st.education_level), words(st.home_area)].filter(Boolean).join(" · ")),
          el("span", { class: "chips" }, (st.skills || []).slice(0, 3).map((x) => el("span", {}, words(x))))),
        el("span", { class: "stu-side" }, el("b", {}, Number(st.rating_avg || 0).toFixed(1)), el("small", {}, "★"),
          st.is_minor ? el("i", { class: "minor" }, "under 18") : null),
        (st.endorsements || []).length ? el("span", { class: "stu-endorse" }, "★ Endorsed by ", st.endorsements.map((e) => e.ambassador_first_name).join(", ")) : null,
        el("span", { class: "stu-go" }, "View profile →"));
    })) : el("p", { class: "muted" }, "No students match.");
    setTimeout(() => { if (grid.isConnected) grid.querySelector?.(".stu-card")?.click(); }, 50);   // show the first profile
    // filters: chip groups that apply straight away, kept when the page redraws
    const q = new URLSearchParams(query.replace(/^&/, ""));
    const state = { skills: (q.get("skills") || "").split(",").filter(Boolean), platforms: (q.get("platforms") || "").split(",").filter(Boolean),
                    area: q.get("area") || "", education_level: q.get("education_level") || "", min_rating: q.get("min_rating") || "" };
    const apply = safe(async () => {
      const p = new URLSearchParams();
      if (state.skills.length) p.set("skills", state.skills.join(","));
      if (state.platforms.length) p.set("platforms", state.platforms.join(","));
      for (const k of ["area", "education_level", "min_rating"]) if (state[k]) p.set(k, state[k]);
      render(await views.students(p.toString() ? "&" + p.toString() : ""));
    });
    const group = (title, key, options, multi) => el("div", { class: "fb-group" }, el("span", { class: "fb-title" }, title),
      el("div", { class: "fb-chips" }, options.map(([v, text]) => {
        const on = multi ? state[key].includes(v) : state[key] === v;
        return el("button", { type: "button", class: "ghost fb-chip" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => {
          if (multi) state[key] = on ? state[key].filter((x) => x !== v) : [...state[key], v];
          else state[key] = on ? "" : v;
          apply(); } }, text);
      })));
    const opts = (list) => list.map((v) => [v, words(v).replace(/\b(en|ar)$/, (m) => m.toUpperCase())]);
    const active = state.skills.length + state.platforms.length + ["area", "education_level", "min_rating"].filter((k) => state[k]).length;
    const filters = el("div", { class: "fb" },
      group("Skills", "skills", opts(["video", "photography", "editing", "design", "copywriting_en", "copywriting_ar", "voiceover"]), true),
      group("Posts on", "platforms", [["instagram", "Instagram"], ["tiktok", "TikTok"], ["snapchat", "Snapchat"], ["youtube", "YouTube"], ["x", "X"]], true),
      group("Lives in", "area", opts(["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma"]), false),
      el("div", { class: "fb-pair" },
        group("Studying at", "education_level", [["school", "School"], ["university", "University"]], false),
        group("Rating", "min_rating", [["3", "3★ and up"], ["4", "4★ and up"], ["4.5", "4.5★ and up"]], false)),
      el("div", { class: "fb-foot" }, el("span", {}, `${page.total} creator${page.total === 1 ? "" : "s"} match`),
        active ? el("button", { type: "button", class: "ghost fb-clear", onclick: () => { for (const k in state) state[k] = Array.isArray(state[k]) ? [] : ""; apply(); } }, `Clear ${active} filter${active > 1 ? "s" : ""}`) : null));
    return el("div", {}, el("h2", {}, "Find young creators"), filters,
      el("p", { class: "tag" }, `(${page.total} creators · click one to see their profile on the right)`),
      el("div", { class: "stu-split" }, grid, pane));
  },

  async collabs() {
    const list = await Liwa.get(`${B}/collaborations`);
    const out = el("div", {}, el("h2", {}, "Collaborations"));
    const STAGES = [["story_session", "Story session"], ["creating", "Creating"], ["submitted", "Work submitted"], ["approved", "Approved"]];
    const day = (d) => d ? new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "Not set";
    const chip = (t, tone) => el("span", { class: "t-chip " + (tone || "") }, words(t));
    const toneOf = (st) => ({ approved: "good", completed: "good", scheduled: "wait", submitted: "wait", creating: "wait", story_session: "wait" }[st] || "bad");
    for (const c of list) {
      const at = STAGES.findIndex(([k]) => k === c.status);
      const stepper = el("ol", { class: "cl-steps" }, STAGES.map(([k, label], i) =>
        el("li", { class: i < at ? "done" : i === at ? "now" : "" }, el("i", {}, i < at || c.status === "approved" ? "✓" : String(i + 1)), label)));
      const publicLabel = (x) => x.status !== "completed" ? null : !x.shared_publicly ? "Not shared by the student"
        : x.hidden_by_business_at ? "Hidden from your page" : "Shown on your page";
      const sessions = c.story_sessions.length ? el("ul", { class: "cl-list" }, c.story_sessions.map((x) => el("li", {},
        el("div", { class: "cl-row" }, el("b", {}, day(x.scheduled_at)), chip(x.status, toneOf(x.status))),
        el("p", {}, `${x.location_text || "Place not set"}${x.is_public_location ? " (public place)" : ""}${x.supervisor_name ? " · Supervisor: " + x.supervisor_name : ""}`),
        x.notes_en ? el("p", { class: "muted" }, x.notes_en) : null,
        publicLabel(x) ? el("p", { class: "muted" }, publicLabel(x)) : null,
        el("div", { class: "row-actions" },
          x.status === "scheduled" ? [
            button("Confirm it happened", async () => { await Liwa.patch(`${B}/story-sessions/${x.id}`, { action: "confirm" }); go("collabs"); }),
            button("Cancel", async () => { await Liwa.patch(`${B}/story-sessions/${x.id}`, { action: "cancel" }); go("collabs"); }, "ghost danger")]
          : x.status === "completed" && x.shared_publicly ? (x.hidden_by_business_at
              ? button("Show on my page", async () => { await Liwa.patch(`${B}/story-sessions/${x.id}`, { action: "show_story" }); go("collabs"); })
              : button("Hide from public", async () => { await Liwa.patch(`${B}/story-sessions/${x.id}`, { action: "hide_story" }); go("collabs"); }, "ghost")) : null))))
        : el("p", { class: "muted" }, "No story session booked yet.");
      const work = c.deliverables.length ? el("ul", { class: "cl-list" }, c.deliverables.map((d) => el("li", {},
        el("div", { class: "cl-row" }, el("b", {}, words(d.platform)), chip(d.status, toneOf(d.status))),
        d.post_url ? el("a", { href: d.post_url, target: "_blank", rel: "noopener noreferrer", class: "cl-link" }, "Open the post ↗") : null,
        d.caption ? el("p", {}, d.caption) : null,
        d.feedback ? el("p", { class: "muted" }, `Your feedback: ${d.feedback}`) : null,
        d.status === "submitted" ? el("div", { class: "row-actions" },
          button("Approve", async () => { await Liwa.patch(`${B}/deliverables/${d.id}`, { status: "approved" }); go("collabs"); }),
          button("Request changes", async () => { await Liwa.patch(`${B}/deliverables/${d.id}`, { status: "changes_requested", feedback: ask("Feedback") }); go("collabs"); }, "ghost")) : null)))
        : el("p", { class: "muted" }, "Nothing submitted yet.");
      out.append(el("article", { class: "card collab-card cl" },
        el("header", { class: "cl-head" },
          el("span", { class: "cl-av" }, (c.student.full_name || "?").charAt(0)),
          el("div", {}, el("p", { class: "tag" }, "(gig)"), el("h3", {}, c.gig.title_en || c.gig.title_ar),
            el("p", { class: "cl-who" }, "with ", studentLink(c.student.id || c.student_id, c.student.full_name), c.student.is_minor ? el("span", { class: "cl-minor" }, "under 18") : null)),
          chip(c.status, toneOf(c.status))),
        stepper,
        el("dl", { class: "cl-facts" }, el("div", {}, el("dt", {}, "Creator code"), el("dd", {}, c.creator_code || "—")),
          el("div", {}, el("dt", {}, "Story sessions"), el("dd", {}, String(c.story_sessions.length))),
          el("div", {}, el("dt", {}, "Pieces of work"), el("dd", {}, String(c.deliverables.length)))),
        el("div", { class: "cl-cols" },
          el("section", {}, el("h4", {}, "Story session"), sessions),
          el("section", {}, el("h4", {}, "Their work"), work)),
        c.status === "approved" && !c.my_rating ? el("div", { class: "row-actions" }, button("Rate this student", async () => {
          await Liwa.post(`${B}/collaborations/${c.id}/ratings`, { stars: Number(ask("Stars 1-5", "5")), comment: ask("Comment") }); go("collabs"); })) : null));
    }
    if (!list.length) out.append(el("p", { class: "muted" }, "No collaborations yet."));
    return out;
  },

  async events() {
    const list = await Liwa.get(`${B}/events`);
    const panel = el("div");
    const actions = (e) => [
        e.status === "draft" ? button("Submit for approval", async () => { await Liwa.post(`${B}/events/${e.id}/submit`); go("events"); }) : null,
        ["draft", "pending", "published"].includes(e.status) ? button("Capacity", async () => {
          await Liwa.patch(`${B}/events/${e.id}`, { capacity: Number(ask("Capacity", e.capacity)) }); go("events"); }, "ghost") : null,
        e.status === "published" ? button("Completed", async () => { await Liwa.patch(`${B}/events/${e.id}`, { status: "completed" }); go("events"); }, "ghost") : null,
        ["draft", "pending", "published"].includes(e.status) ? button("Cancel", async () => { await Liwa.patch(`${B}/events/${e.id}`, { status: "cancelled" }); go("events"); }, "ghost danger") : null,
        button("Attendees", async () => {
          const att = await Liwa.get(`${B}/events/${e.id}/attendees`);
          show(panel, el("h3", {}, `Attendees: ${e.title_en}`),
            form([["ticket_code", "Ticket code"]], "Check in", async (d) => {
              const r = await Liwa.post(`${B}/events/${e.id}/checkin`, d);
              flash(r.already_checked_in ? "Already checked in" : `Checked in (party of ${r.party_size})`); }),
            table(att, ["ticket_code", "holder_display_name", "party_size", "status", "checked_in_at"]));
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, "ghost"),
        button("Volunteers", async () => {
          const vols = await Liwa.get(`${B}/events/${e.id}/volunteers`);
          const rows = vols.map((v) => ({ ...v, student_name: v.student.full_name, is_minor: v.student.is_minor }));
          show(panel, el("h3", {}, `Volunteers: ${e.title_en}`), table(rows, ["student_name", "is_minor", "role_text", "status", "hours"], (v) =>
            v.status === "applied" ? [
              button("Approve", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "approved" }); flash("Approved"); }),
              button("Reject", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "rejected" }); flash("Rejected"); }, "danger")]
            : v.status === "approved" ? [
              button("Attended", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "attended", hours: Number(ask("Hours", "3")) }); flash("Hours verified"); }),
              button("No-show", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "no_show" }); flash("Marked no-show"); }, "secondary")] : []));
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, "ghost"),
    ];
    // ---- calendar: a month grid with the events laid on their days, an agenda beside it, details below ----
    const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const key2 = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dated = list.filter((e) => e.starts_at).map((e) => ({ e, d: new Date(e.starts_at) })).sort((x, y) => x.d - y.d);
    const byDay = {};
    for (const x of dated) (byDay[key(x.d)] = byDay[key(x.d)] || []).push(x);
    const today = day0(new Date());
    const next = dated.find((x) => x.d >= today) || dated[dated.length - 1];
    let month = next ? new Date(next.d.getFullYear(), next.d.getMonth(), 1) : new Date(today.getFullYear(), today.getMonth(), 1);
    let chosen = next ? next.e : null;

    const detail = el("div", { class: "ev-detail" });
    const grid = el("div", { class: "cal-grid" });
    const title = el("div", { class: "cal-title" });
    const agenda = el("div", { class: "agenda" });

    const showDetail = (e) => {
      chosen = e;
      if (!e) { detail.replaceChildren(el("div", { class: "ev-empty" }, el("p", { class: "tag" }, "(event details)"),
        el("h3", {}, "Pick an event"), el("p", { class: "muted" }, "Click a day on the calendar or an event in the list to see everything about it here."))); paint(); return; }
      panel.replaceChildren();
      const d = e.starts_at ? new Date(e.starts_at) : null, end = e.ends_at ? new Date(e.ends_at) : null;
      detail.replaceChildren(el("article", { class: "ev-card" },
        (() => { const im = el("div", { class: "ev-img" }, el("span", { class: "ev-status s-" + e.status }, words(e.status)));
          im.style.backgroundImage = `url("${EVENT_REAL[e.type] || pic(0)}")`; return im; })(),
        el("div", { class: "ev-body" },
          el("p", { class: "tag" }, `(${words(e.type)}${e.area ? " · " + words(e.area) : ""})`),
          el("h3", { class: "ev-title" }, e.title_en || e.title_ar),
          el("p", { class: "ev-when" }, d ? d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Date to be set",
            d ? el("span", {}, " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + (end ? " – " + end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "")) : null),
          e.description_en ? el("p", { class: "ev-desc" }, e.description_en) : null,
          el("h4", { class: "ev-h" }, "At a glance"),
          el("dl", { class: "ev-grid" }, [
            ["Places", fmt(e.capacity) || "—"], ["Price", Number(e.base_price_aed) ? `${fmt(e.base_price_aed)} AED` : "Free"],
            ["Volunteers needed", fmt(e.volunteer_slots) || "0"], ["Ages", e.min_age ? `${e.min_age}+` : "All ages"],
          ].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
          el("h4", { class: "ev-h" }, "Details for visitors"),
          el("ul", { class: "ev-list" }, [
            ["", "Where", [e.location_text, words(e.area)].filter(Boolean).join(" · ") || "Not set"],
            ["", "Good for", (e.interests || []).map(words).join(", ") || "Everyone"],
            ["", "Family friendly", e.family_friendly ? "Yes" : "No"],
            ["", "Passport stamp", e.gives_stamp ? "Yes, visitors collect a stamp" : "No stamp"],
            ["", "Accessibility", e.accessibility_notes_en || "No notes"],
          ].map(([, k, v]) => el("li", {}, el("div", {}, el("b", {}, k), el("span", {}, v))))),
          e.rejection_note ? el("p", { class: "ev-note" }, "Organiser note: " + e.rejection_note) : null,
          el("div", { class: "row-actions" }, actions(e)))));
      paint();
    };

    function paint() {
      title.replaceChildren(
        el("button", { type: "button", class: "ghost round", "aria-label": "Previous month", onclick: () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); paint(); } }, "←"),
        el("h3", {}, el("i", { class: "cal-yr" }, String(month.getFullYear())), el("b", {}, month.toLocaleDateString([], { month: "long" })), el("i", { class: "cal-yr" }, String(month.getFullYear()))),
        el("button", { type: "button", class: "ghost round", "aria-label": "Next month", onclick: () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); paint(); } }, "→"));
      const first = (month.getDay() + 6) % 7, days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      const cells = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => el("span", { class: "cal-wd" }, w));
      for (let i = 0; i < first; i++) cells.push(el("span", { class: "cal-cell pad" }));
      for (let n = 1; n <= days; n++) {
        const d = new Date(month.getFullYear(), month.getMonth(), n), evs = byDay[key(d)] || [];
        const c = el("button", { type: "button", class: "cal-cell" + (evs.length ? " has" : "") + (+d === +today ? " today" : "")
                                                  + (evs.some((x) => x.e === chosen) ? " sel" : "") }, el("span", { class: "n" }, n));
        if (evs.length) {
          c.style.setProperty("--pic", `url("${EVENT_PIC[evs[0].e.type] || pic(n)}")`);
          c.append(el("span", { class: "cal-ev" }, evs[0].e.title_en || evs[0].e.title_ar), ...(evs.length > 1 ? [el("span", { class: "more" }, `+${evs.length - 1}`)] : []));
          c.addEventListener("click", () => showDetail(evs[0].e));
        } else c.addEventListener("click", () => { chosen = null; panel.replaceChildren();
          detail.replaceChildren(el("div", { class: "ev-empty" }, el("p", { class: "tag" }, "(" + d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + ")"),
            el("h3", {}, "Nothing on this day"), el("p", { class: "muted" }, "No events are planned for this date. You can add one with the form below."),
            button("Plan an event on this day", () => { const i = document.querySelector('input[name="starts_at"]');
              if (i) { i.value = `${key2(d)}T10:00`; i.dispatchEvent(new Event("input", { bubbles: true })); i.scrollIntoView({ behavior: "smooth", block: "center" }); } })));
          grid.querySelectorAll(".cal-cell.sel").forEach((x) => x.classList.remove("sel")); c.classList.add("sel"); });
        cells.push(c);
      }
      grid.replaceChildren(...cells);
      agenda.replaceChildren(el("p", { class: "tag" }, "(all events · latest first)"), ...(dated.length ? [...dated].reverse().map(({ e, d }) =>
        el("button", { type: "button", class: "ag-item" + (e === chosen ? " sel" : "") + (d < today ? " past" : ""),
                       onclick: () => { month = new Date(d.getFullYear(), d.getMonth(), 1); showDetail(e); } },
          el("span", { class: "ag-d" }, el("b", {}, pad(d.getDate())), `${d.toLocaleDateString([], { month: "short" })} ${d.getFullYear()}`),
          el("span", { class: "ag-t" }, e.title_en || e.title_ar, el("small", {}, `${words(e.type)} · ${words(e.status)}`)),
          el("i", { class: "dot s-" + e.status }))) : [el("p", { class: "muted" }, "No events yet.")]),
        ...list.filter((e) => !e.starts_at).map((e) => el("button", { type: "button", class: "ag-item", onclick: () => showDetail(e) },
          el("span", { class: "ag-d" }, el("b", {}, "--"), "tbc"), el("span", { class: "ag-t" }, e.title_en || e.title_ar, el("small", {}, words(e.status))))));
    }

    const out = el("div", {}, el("h2", {}, "Year-round events"),
      el("div", { class: "ev2" },
        el("div", { class: "ev2-left" }, el("div", { class: "cal-main cal-sm" }, title, grid), agenda),
        el("div", { class: "ev2-right" }, detail, panel)),
      el("h2", {}, "New event (draft)"),
      stepForm({
        submit: "Create draft", note: "The organisers check every event before it goes on the festival calendar.",
        steps: [
          { title: "What is it?", lede: "Name it the way visitors would search for it, and say what they'll do.", fields: [
            { name: "title_en", label: "Title", placeholder: "e.g. Breakfast and a date-farm walk", required: true, attrs: { maxlength: "200" } },
            { name: "type", label: "Kind of event", type: "choice", required: true, value: "farm_visit",
              options: ["tour", "heritage_site", "farm_visit", "harvest", "workshop", "seasonal_event", "other"] },
            { name: "description_en", label: "Description", type: "textarea", required: true, attrs: { maxlength: "4000" },
              placeholder: "What happens, who leads it, what visitors taste, make or see.", hint: "Two or three sentences are enough." },
            { name: "interests", label: "Good for people who like", type: "tags", strict: true, suggest: ["heritage", "desert_nature", "farms_food", "crafts", "adventure", "family"] }] },
          { title: "When and where", lede: "Visitors plan their festival day around this.", fields: [
            { name: "starts_at", label: "Starts", type: "datetime-local", half: true, required: true },
            { name: "ends_at", label: "Ends", type: "datetime-local", half: true, required: true },
            { name: "duration_minutes", label: "Length (minutes)", type: "number", attrs: { min: "15", step: "15" }, placeholder: "Worked out from the times",
              hint: "Leave empty to use the time between start and end." },
            { name: "area", label: "Area", type: "choice", required: true, value: "liwa", options: AREAS },
            { name: "location_text", label: "Meeting point", required: true, placeholder: "e.g. Main gate of the farm, Hameem road", attrs: { maxlength: "500" } },
            { name: "lat", label: "Latitude (optional)", type: "number", half: true, placeholder: "23.13", hint: "Empty: the centre of the area is used." },
            { name: "lng", label: "Longitude (optional)", type: "number", half: true, placeholder: "53.8" }] },
          { title: "Who can come", lede: "Places, price and anything visitors should know before booking.", fields: [
            { name: "capacity", label: "Places", type: "number", half: true, required: true, attrs: { min: "1" }, placeholder: "20" },
            { name: "base_price_aed", label: "Price per person", type: "money", half: true, hint: "Use 0 for a free event." },
            { name: "min_age", label: "Minimum age (optional)", type: "number", attrs: { min: "0" } },
            { name: "family_friendly", label: "Family friendly", type: "switch", value: true, hint: "Children are welcome with their families." },
            { name: "accessibility_notes_en", label: "Accessibility", placeholder: "e.g. Sandy ground, shaded seating, no wheelchair access to the grove" }] },
          { title: "Volunteers and stamps", fields: [
            { name: "volunteer_slots", label: "Student volunteers needed", type: "number", attrs: { min: "0" }, placeholder: "0",
              hint: "Young people from the region can help host, guide or document it." },
            { name: "gives_stamp", label: "Gives a passport stamp", type: "switch", value: true, hint: "Visitors collect a festival stamp for coming." }] },
        ],
        preview: (v) => previewCard({ img: EVENT_REAL[v.type] || "/img/products/sunrise-dune-walk.jpg", tag: `(${words(v.type || "event")} · ${words(v.area || "al dhafra")})`,
          title: v.title_en || "Your event's title", text: v.description_en || "The description appears here.",
          facts: [["When", v.starts_at ? when(v.starts_at) : "Not set"], ["Places", v.capacity ?? "—"],
                  ["Price", v.base_price_aed ? `${fmt(v.base_price_aed)} AED` : "Free"], ["Stamp", v.gives_stamp ? "Yes" : "No"]] }),
        onSubmit: async (d) => {
          if (new Date(d.ends_at) <= new Date(d.starts_at)) { flash("The end must be after the start.", true); return; }
          d.duration_minutes ??= Math.round((new Date(d.ends_at) - new Date(d.starts_at)) / 60000);
          const [lat, lng] = AREA_CENTRE[d.area] || AREA_CENTRE.liwa;
          d.lat ??= lat; d.lng ??= lng;
          await Liwa.post(`${B}/events`, d); flash("Event saved as a draft"); go("events");
        },
      }));
    showDetail(chosen);
    return out;
  },

  async internships() {
    const list = await Liwa.get(`${B}/internships`);
    const pls = await Promise.all(list.map((i) => ["open", "closed"].includes(i.status) ? Liwa.get(`${B}/internships/${i.id}/placements`).catch(() => []) : []));
    const TRACK_PIC = { documenting: "/img/ch-stories.jpg", marketing: "/img/ch-crafts.jpg", guiding: "/img/ch-desert.jpg",
                        hosting: "/img/ch-festival.jpg", operations: "/img/ch-farms.jpg" };
    const panel = el("div", { class: "intern-detail" });
    const endorsementText = (es) => es.map((e) => `${e.ambassador_first_name} (${words(e.area)}): "${e.note}"`).join(" · ");
    const fmtDay = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString([], { day: "2-digit", month: "short" }) : "—";
    const showPlacements = async (i) => {
      const rows = await Liwa.get(`${B}/internships/${i.id}/placements`);
      const view = rows.map((p) => ({ ...p, student_name: p.student.full_name, under_18: p.student.is_minor,
        school: p.student.institution_name, endorsed_by_ambassador: endorsementText(p.endorsements) }));
      show(panel, el("section", { class: "panel" },
        el("div", { class: "panel-head" }, el("h2", {}, `Applicants and interns: ${i.title_en || i.title_ar}`)),
        el("p", { class: "muted" }, `Supervisor: ${i.supervisor_name}. Under-18 interns' guardians are told when they're accepted and when they finish.`),
        table(view, ["student_name", "under_18", "school", "status", "message", "endorsed_by_ambassador", "hours_verified", "hours_submitted", "verification_code"], (p) =>
          p.status === "applied" ? [
            button("Accept", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "accept" }); flash("Accepted"); showPlacements(i); }),
            button("Reject", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "reject" }); flash("Rejected"); showPlacements(i); }, "danger")]
          : p.status === "active" ? [
            button("Hours", () => show(panel, el("section", { class: "panel" },
              el("div", { class: "panel-head" }, el("h2", {}, `${p.student.full_name}: hours`)),
              table(p.logs, ["work_date", "hours", "summary", "status"], (lg) => lg.status === "submitted" ? [
                button("Verify", async () => { await Liwa.patch(`${B}/internship-logs/${lg.id}`, { decision: "verify" }); flash("Verified"); showPlacements(i); }),
                button("Reject", async () => { await Liwa.patch(`${B}/internship-logs/${lg.id}`, { decision: "reject" }); flash("Rejected"); showPlacements(i); }, "danger")] : []),
              button("Back", () => showPlacements(i), "secondary")))),
            button("Complete", async () => {
              const r = await Liwa.post(`${B}/internship-placements/${p.id}/complete`, { note: ask("A short note about their work (optional)") || null });
              flash(`Completed: ${r.verified_hours} hours. Verification code ${r.verification_code}`); showPlacements(i);
            }, "secondary")]
          : [])));
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const open = list.filter((i) => i.status === "open");
    // applicants beside each internship, like the gigs page
    const applicantsBox = (i, rows) => el("div", { class: "gg-apps" },
      el("h4", {}, "Applicants ", el("span", { class: "dz-count" }, String(rows.length))),
      rows.length ? el("ul", {}, rows.map((p) => el("li", { class: "gg-app" },
        el("span", { class: "gg-av" }, (p.student.full_name || "?").charAt(0)),
        el("span", { class: "gg-who" }, studentLink(p.student.id || p.student_id, p.student.full_name),
          el("small", {}, [p.student.institution_name, p.student.is_minor ? "under 18" : null, p.hours_verified ? `${p.hours_verified} h verified` : null].filter(Boolean).join(" · ")),
          p.message ? el("q", {}, p.message) : null),
        el("span", { class: "gg-act" }, el("span", { class: "t-chip " + ({ active: "good", completed: "good", applied: "wait" }[p.status] || "bad") }, words(p.status)),
          p.status === "applied" ? [
            button("Accept", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "accept" }); flash("Accepted"); go("internships"); }),
            button("Reject", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "reject" }); go("internships"); }, "ghost danger")] : null))))
        : el("p", { class: "muted" }, ["open", "closed"].includes(i.status) ? "No one has applied yet." : "Students can apply once the organisers approve it."));
    const cards = list.map((i, n) => el("div", { class: "ic-row" }, el("article", { class: "intern-card" },
      el("div", { class: "ic-pic" }, el("img", { src: realPic(i.title_en, n), alt: "", loading: "lazy" }),
        el("span", { class: "ic-status s-" + i.status }, words(i.status))),
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(${words(i.track)} · ${words(i.area)})`),
        el("h3", {}, i.title_en || i.title_ar),
        el("p", { class: "ic-dates" }, `${fmtDay(i.starts_on)} – ${fmtDay(i.ends_on)} · ${i.hours_per_week} h a week`),
        el("div", { class: "ic-facts" },
          el("span", {}, el("b", {}, String(Number(i.stipend_aed || 0).toFixed(0))), "AED stipend"),
          el("span", {}, el("b", {}, `${i.seats_left}/${i.seats}`), "places left"),
          el("span", {}, el("b", {}, String(i.applicants || 0)), "applicants")),
        el("p", { class: "muted" }, `Funding: ${words(i.funding_source || i.funding_requested)}${i.funding_source ? "" : " (requested)"} · Supervisor: ${i.supervisor_name}`),
        i.review_note ? el("p", { class: "ic-note" }, `Organiser's note: ${i.review_note}`) : null,
        el("div", { class: "ic-actions" },
          ["draft", "rejected"].includes(i.status) ? button("Submit for approval", async () => { await Liwa.post(`${B}/internships/${i.id}/submit`); flash("Sent to the organisers"); go("internships"); }) : null,
          ["open", "closed"].includes(i.status) ? button("Applicants & interns", () => showPlacements(i)) : null,
          i.status === "open" ? button("Close", async () => { await Liwa.post(`${B}/internships/${i.id}/close`); go("internships"); }, "secondary") : null))), applicantsBox(i, pls[n])));
    const tile = (n, label, accent) => el("div", { class: "stat-tile" + (accent ? " accent" : "") }, el("b", {}, pad(n)), el("span", {}, label));
    return el("div", {},
      el("h2", {}, "Internships"),
      el("div", { class: "stat-row" },
        tile(open.length, "open internships", true),
        tile(list.reduce((t, i) => t + (i.applicants || 0), 0), "applicants"),
        tile(open.reduce((t, i) => t + (i.seats_left || 0), 0), "places left"),
        tile(list.filter((i) => i.status === "pending" || i.status === "draft").length, "waiting to go live")),
      list.length ? el("div", { class: "ic-list" }, cards) : el("p", { class: "muted" }, "No internships yet. Create your first one below."),
      panel,
      el("h2", {}, "New internship (draft)"),
      stepForm({
        submit: "Create draft", note: "Submit it for approval when it's ready. The organisers decide who funds the stipend.",
        steps: [
          { title: "The role", lede: "What will the intern learn and do with you?", fields: [
            { name: "title_en", label: "Title", placeholder: "e.g. Farm-stay hosting trainee", required: true, attrs: { maxlength: "200" } },
            { name: "track", label: "Track", type: "choice", required: true, value: "hosting", options: ["documenting", "marketing", "guiding", "hosting", "operations"] },
            { name: "description_en", label: "What the intern will do", type: "textarea", attrs: { maxlength: "4000" },
              placeholder: "A normal day, the skills they'll pick up, and who they'll work with." }] },
          { title: "When and where", fields: [
            { name: "starts_on", label: "Starts", type: "date", half: true, required: true },
            { name: "ends_on", label: "Ends", type: "date", half: true, required: true },
            { name: "hours_per_week", label: "Hours a week", type: "number", required: true, attrs: { min: "1", max: "40" }, placeholder: "12" },
            { name: "area", label: "Area", type: "choice", required: true, value: "liwa", options: AREAS }] },
          { title: "Places and stipend", fields: [
            { name: "seats", label: "Places", type: "number", half: true, attrs: { min: "1", max: "50" }, placeholder: "1" },
            { name: "stipend_aed", label: "Stipend per intern", type: "money", half: true },
            { name: "min_age", label: "Minimum age (optional)", type: "number", attrs: { min: "13", max: "30" } }] },
          { title: "Supervision and funding", fields: [
            { name: "supervisor_name", label: "Supervisor's name", required: true, placeholder: "Who looks after the intern day to day" },
            { name: "funding_requested", label: "Who should fund the stipend?", type: "choice", value: "committee", required: true,
              options: [["committee", "Festival committee"], ["business", "Our business"], ["other", "Other"]] }] },
        ],
        preview: (v) => previewCard({ img: realPic(v.title_en, 2), tag: `(${words(v.track || "internship")} · ${words(v.area || "al dhafra")})`,
          title: v.title_en || "Your internship's title", text: v.description_en || "What the intern will do appears here.",
          facts: [["Dates", v.starts_on ? `${day(v.starts_on)} – ${day(v.ends_on)}` : "Not set"], ["Hours", v.hours_per_week ? `${v.hours_per_week} a week` : "—"],
                  ["Places", v.seats ?? 1], ["Stipend", `${fmt(v.stipend_aed || 0)} AED`]] }),
        onSubmit: async (d) => { await Liwa.post(`${B}/internships`, d); flash("Draft created. Submit it for approval."); go("internships"); },
      }));
  },

  async results(query = "") {
    const [stats, codes] = await Promise.all([Liwa.get(`${B}/stats${query}`), Liwa.get(`${B}/codes`)]);
    const q = new URLSearchParams(query.replace(/^\?/, ""));
    const sum = (rows, k) => (rows || []).reduce((t, r) => t + Number(r[k] || 0), 0);
    const filter = form([["from", "From", "date"], ["to", "To", "date"]], "Apply", async (d) => render(await views.results("?" + new URLSearchParams(d).toString())));
    if (q.get("from")) filter.elements.from.value = q.get("from");
    if (q.get("to")) filter.elements.to.value = q.get("to");
    const range = q.get("from") || q.get("to") ? `${q.get("from") || "the start"} to ${q.get("to") || "today"}` : "All of this edition";
    // each section: a few figures first, its table one click away
    const n = (v) => Number(v || 0);
    const money = (v) => n(v).toLocaleString("en", { maximumFractionDigits: 2 });
    const top = (rows, k) => (rows || []).reduce((best, r) => (!best || n(r[k]) > n(best[k]) ? r : best), null);
    const dayName = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString([], { day: "numeric", month: "short" }) : "—";
    const section = (title, tone, figures, rows, cols, chart) => {
      const holder = el("div", { class: "rs-table", hidden: true });
      const toggle = el("button", { type: "button", class: "ghost rs-toggle", "aria-expanded": "false", onclick: () => {
        if (!holder.childNodes.length) holder.append(table(rows, cols));
        holder.hidden = !holder.hidden;
        toggle.setAttribute("aria-expanded", String(!holder.hidden));
        toggle.textContent = holder.hidden ? "View table" : "Hide table";
      } }, "View table");
      return el("div", { class: "dz-sheet rs" + (tone ? " " + tone : "") },
        el("div", { class: "rs-head" }, el("h3", {}, title), (rows || []).length ? toggle : null),
        chart || hbars(figures.filter(([, v]) => !isNaN(parseFloat(String(v).replace(/,/g, "")))).map(([label, value], i) =>
          ({ label, value: parseFloat(String(value).replace(/,/g, "")), display: value, color: CHART_COLORS[i % CHART_COLORS.length] }))),
        figures.filter(([, v]) => isNaN(parseFloat(String(v).replace(/,/g, "")))).map(([label, value, sub]) =>
          el("p", { class: "rs-note" }, el("span", {}, label + ": "), el("b", {}, String(value)), sub ? ` (${sub})` : "")),
        (rows || []).length ? holder : el("p", { class: "muted" }, "Nothing in these dates yet."));
    };
    const st = stats.stamps_per_day || [], od = stats.orders_per_day || [], bc = stats.by_creator_code || [], ev = stats.events || [];
    const bestStamp = top(st, "stamps"), bestOrder = top(od, "orders"), topCode = top(bc, "revenue_aed");
    const totalStamps = sum(st, "stamps"), totalOrders = sum(od, "orders");
    const FOLLOW = el("section", { class: "chart" }, el("div", { class: "chart-head" }, el("div", {}, el("p", { class: "tag" }, "(this edition)"), el("h3", { class: "chart-title" }, "Followers, stamps and orders"))),
        columns([{ label: "Followers", value: n(stats.followers_total), color: CHART_COLORS[0] }, { label: "Gained in these dates", value: n(stats.followers_gained), color: CHART_COLORS[1] },
               { label: "Stamps given", value: totalStamps, color: CHART_COLORS[2] }, { label: "Orders", value: totalOrders, color: CHART_COLORS[3] }]));
    const DATES = el("div", { class: "dz-sheet green" }, el("h3", {}, "Dates"), filter);
    return el("div", { class: "dz dz-pay" },
      el("div", { class: "dz-top" }, el("div", {}, el("p", { class: "dz-kicker" }, range))),
      ...(await (async () => { const [g, oc] = await views.glance(); return [el("div", { class: "ov-row ov-top" }, g, FOLLOW), DATES, oc]; })()),
      el("div", { class: "ov-row" },
        section("Stamps per day", "", [["Stamps", totalStamps], ["A day on average", st.length ? (totalStamps / st.length).toFixed(1) : 0],
          ["Busiest day", bestStamp ? dayName(bestStamp.day) : "—", bestStamp ? `${bestStamp.stamps} stamps` : null]], st, ["day", "stamps"],
          el("div", {}, lineChart(st, "stamps", CHART_COLORS[0], "Stamps per day"), el("p", { class: "rs-note" }, el("span", {}, "Stamps: "), el("b", {}, String(totalStamps)), " · ", el("span", {}, "A day on average: "), el("b", {}, st.length ? (totalStamps / st.length).toFixed(1) : "0")))),
      section("Sales by creator code", "purple", [["Codes", bc.length], ["Orders through codes", sum(bc, "orders")],
        ["Revenue (AED)", money(sum(bc, "revenue_aed"))], ["Top code", topCode && n(topCode.revenue_aed) ? topCode.code : "—"]], bc, ["code", "orders", "revenue_aed"],
        bc.length ? el("div", {}, pieChart(bc.map((r, i) => ({ label: r.code, value: n(r.revenue_aed), display: `${money(r.revenue_aed)} AED · ${n(r.orders)} orders`, color: CHART_COLORS[i % CHART_COLORS.length] }))),
          el("p", { class: "rs-note" }, el("span", {}, "Codes: "), el("b", {}, String(bc.length)), " · ", el("span", {}, "Revenue (AED): "), el("b", {}, money(sum(bc, "revenue_aed"))))) : null)),
      el("div", { class: "ov-row" }, section("Your events", "", [["Events", ev.length], ["Bookings", sum(ev, "bookings")], ["Guests", sum(ev, "guests")], ["Checked in", sum(ev, "checked_in")]],
        ev, ["title_en", "starts_at", "status", "bookings", "guests", "checked_in"],
        columns([["Events", ev.length], ["Bookings", sum(ev, "bookings")], ["Guests", sum(ev, "guests")], ["Checked in", sum(ev, "checked_in")]].map(([label, value], i) => ({ label, value, color: CHART_COLORS[i] })))),
      section("Creator codes", "purple", [["Codes", codes.length], ["Visits", sum(codes, "visits")], ["Confirmed orders", sum(codes, "confirmed_orders")],
        ["Commission (AED)", money(sum(codes, "commission_aed"))]], codes,
        ["code", "student_name", "commission_percent", "visits", "confirmed_orders", "revenue_aed", "commission_aed"])));
  },

  async earnings() {
    const page = await Liwa.get(`${B}/earnings?page_size=100`);
    const selected = new Set();
    return el("div", { class: "dz dz-pay" },
      el("div", { class: "dz-top" }, el("div", {}, el("p", { class: "dz-kicker" }, "Gig fees, commission and stipends you owe young creators"),
        el("h2", { class: "dz-title" }, "Payments to creators"))),
      el("section", { class: "chart glance" }, el("div", { class: "chart-head" }, el("div", {}, el("p", { class: "tag" }, "(AED)"), el("h3", { class: "chart-title" }, "Owed and paid"))),
        el("div", { class: "glance-body" }, donut([{ label: "Still owed", value: Number(page.totals_aed.owed || 0), color: CHART_COLORS[0] }, { label: "Paid", value: Number(page.totals_aed.paid || 0), color: CHART_COLORS[2] }],
            [fmt(page.totals_aed.owed), "still owed"]),
          hbars([{ label: "Still owed (AED)", value: Number(page.totals_aed.owed || 0), display: fmt(page.totals_aed.owed), color: CHART_COLORS[0] },
                 { label: "Paid (AED)", value: Number(page.totals_aed.paid || 0), display: fmt(page.totals_aed.paid), color: CHART_COLORS[2] },
                 { label: "Payments listed", value: page.items.length, color: CHART_COLORS[1] }]))),
      el("div", { class: "dz-sheet purple" }, el("h3", {}, "Every payment"),
        table(page.items, ["student_name", "type", "amount_aed", "status", "funding_source", "paid_at"], (r) =>
          r.status === "owed" ? [el("input", { type: "checkbox", "aria-label": "Select", onchange: (e) => e.target.checked ? selected.add(r.id) : selected.delete(r.id) })] : [])),
      el("div", { class: "dz-sheet green" }, el("h3", {}, "Mark as paid"),
        el("p", { class: "muted" }, "Tick the owed payments you have settled above, add a note if you like, then mark them paid. This is a record only: no money moves here."),
        form([["note", "Note"]], "Mark selected as paid by us", async (d) => {
          await Liwa.post(`${B}/earnings/mark-paid`, { ids: [...selected], funding_source: "business", ...d }); go("earnings"); })));
  },

  messages: () => threadsView(),
  notifications: () => notificationsView(),
};

// ---- the palm-garden QR (qrtree.js): a live stall QR you tap to flip between garden and scannable code ----
function mountGarden(box, stall, timerEl, linkEl) {
  const canvas = el("canvas", { class: "garden-canvas", "aria-label": "Stall QR code drawn as a palm garden. Tap to show the scannable code." });
  const hint = el("button", { type: "button", class: "garden-hint" }, "Tap the palm to see the QR code");
  const src = new Image();
  const tree = QrTree.create(canvas);
  const flip = () => { const flat = tree.toggle(); hint.textContent = flat ? "Tap the code to grow the palm back" : "Tap the palm to see the QR code"; box.classList.toggle("flat", flat); };
  canvas.addEventListener("click", flip); hint.addEventListener("click", flip);
  src.onload = () => { const m = QrTree.readMatrix(src); if (m) tree.setMatrix(m); };
  box.replaceChildren(canvas, hint);
  let shown = false;                       // stop polling once the garden has been on screen and then left it
  const tick = safe(async () => {
    if (canvas.isConnected) shown = true;
    else if (shown) { clearInterval(timer); return; }
    const q = await Liwa.get(`${B}/stalls/${stall.id}/qr/current`);
    src.src = q.png_data_url;
    if (linkEl && q.scan_url) linkEl.href = q.scan_url;
    if (timerEl) timerEl.textContent = `Code refreshes in ${q.expires_in}s`;
  });
  const timer = setInterval(tick, 4000);
  tick();
  addEventListener("resize", tree.redraw);
  return { stop: () => clearInterval(timer), flip };
}

let qrGarden = null;
function showQr(stall) {
  const screen = document.getElementById("qr-screen");
  document.getElementById("qr-label").textContent = `Stall ${stall.stall_label}`;
  screen.classList.remove("hidden");
  if (qrGarden) qrGarden.stop();
  qrGarden = mountGarden(document.getElementById("qr-garden"), stall, document.getElementById("qr-timer"));
  if (screen.requestFullscreen) screen.requestFullscreen().catch(() => {});
}
document.getElementById("qr-close").addEventListener("click", () => {
  if (qrGarden) { qrGarden.stop(); qrGarden = null; }
  document.getElementById("qr-garden").replaceChildren();
  document.getElementById("qr-screen").classList.add("hidden");
  if (document.fullscreenElement) document.exitFullscreen();
});

// ---- chat window: a floating button bottom right opens your conversations (same as the student portal) ----
const Chat = {
  threads: [], timer: null, btn: null, box: null, count: null,
  seenKey: () => "liwa_seen_" + ME.id,
  seen() { try { return JSON.parse(localStorage.getItem(this.seenKey())) || {}; } catch { return {}; } },
  markSeen(th) { localStorage.setItem(this.seenKey(), JSON.stringify({ ...this.seen(), [th.id]: th.last_message_at })); },
  isNew(th) { return !!th.last_message_at && this.seen()[th.id] !== th.last_message_at; },
  when: (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""),
  setup() {
    this.count = el("b", { class: "bc-count" });
    this.btn = el("button", { type: "button", class: "bc-btn", "aria-label": "Messages", "aria-expanded": "false", onclick: () => (this.box.hidden ? this.open() : this.close()) },
      navIcon("messages"), this.count);
    this.box = el("section", { class: "bc-box", role: "dialog", "aria-label": "Messages" }); this.box.hidden = true;
    this.box.addEventListener("keydown", (e) => { if (e.key === "Escape") this.close(); });
    document.body.append(this.box, this.btn);
    this.refresh().catch(() => {});
    setInterval(() => { if (!document.hidden && this.box.hidden) this.refresh().catch(() => {}); }, 30000);
  },
  async refresh() {
    this.threads = await Liwa.get("/api/v1/threads");
    this.count.textContent = this.threads.filter((th) => this.isNew(th)).length || "";
  },
  close() { clearInterval(this.timer); this.box.hidden = true; this.btn.setAttribute("aria-expanded", "false"); this.btn.focus(); },
  async open() { this.box.hidden = false; this.btn.setAttribute("aria-expanded", "true"); await this.contacts(); },
  head(title, sub, back) {
    return el("div", { class: "bc-head" },
      back ? el("button", { type: "button", class: "bc-round", "aria-label": "All conversations", onclick: () => this.contacts() }, "‹") : null,
      el("div", { class: "bc-grow" }, el("h2", {}, title), sub ? el("small", {}, sub) : null),
      el("button", { type: "button", class: "bc-round", "aria-label": "Close", onclick: () => this.close() }, "×"));
  },
  async contacts() {
    clearInterval(this.timer);
    const body = el("div", { class: "bc-contacts" }, el("p", { class: "muted" }, "Loading…"));
    this.box.replaceChildren(this.head("Messages"), body);
    try { await this.refresh(); } catch (e) { body.replaceChildren(el("p", { class: "muted" }, e.message)); return; }
    body.replaceChildren(...(this.threads.length ? this.threads.map((th) => el("button", { type: "button", class: "bc-contact", onclick: safe(() => this.talk(th)) },
      el("span", { class: "bc-ini" }, (th.student_name || "?").split(" ").map((w) => w[0]).slice(0, 2).join("")),
      el("span", { class: "bc-grow" }, el("strong", {}, th.student_name || "Student"), el("small", {}, th.gig_title_en || "")),
      el("span", { class: "bc-when" }, th.last_message_at ? fmtShort(th.last_message_at) : "", this.isNew(th) ? el("i", { class: "bc-dot", "aria-label": "New" }) : null)))
      : [el("p", { class: "bc-empty" }, "When you choose a student for a gig, your chat with them opens here.")]));
  },
  async talk(th) {
    clearInterval(this.timer);
    const log = el("div", { class: "bc-log" });
    let newest = "";
    const load = async () => {
      const r = await Liwa.get(`/api/v1/threads/${th.id}/messages?page_size=100`);
      const top = r.items[0]?.id || "none";
      if (top === newest || !log.isConnected) return;
      newest = top;
      if (r.items[0]) { th.last_message_at = r.items[0].created_at; this.markSeen(th); }
      this.count.textContent = this.threads.filter((x) => this.isNew(x)).length || "";
      log.replaceChildren(...(r.items.length ? r.items.slice().reverse().map((m) => {
        const mine = m.sender_user_id === ME.id;
        const report = mine ? null : el("button", { type: "button", class: "bc-report", onclick: safe(async () => {
          const reason = prompt("Why are you reporting this message?"); if (!reason) return;
          await Liwa.post("/api/v1/reports", { target_type: "message", target_id: m.id, reason }); flash("Reported. An organiser will review it.");
        }) }, "Report");
        return el("div", { class: "bc-msg" + (mine ? " me" : "") }, m.body,
          el("small", {}, this.when(m.created_at), m.was_redacted ? " · contact details hidden" : "", report ? " · " : "", report));
      }) : [el("p", { class: "bc-empty" }, "Say hello and agree a time for the story session.")]));
      log.scrollTop = log.scrollHeight;
    };
    const input = el("textarea", { rows: 1, maxlength: 2000, required: true, "aria-label": "Message", placeholder: "Write a message" });
    const send = el("form", { class: "bc-send" }, input, el("button", { type: "submit" }, "Send"));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send.requestSubmit(); } });
    send.addEventListener("submit", safe(async (ev) => {
      ev.preventDefault();
      const text = input.value.trim(); if (!text) return;
      await Liwa.post(`/api/v1/threads/${th.id}/messages`, { body: text });
      input.value = ""; await load();
    }));
    this.box.replaceChildren(this.head(th.student_name || "Student", th.gig_title_en, true), log,
      el("p", { class: "bc-note" }, "Keep chats on Liwa. With under-18s, phone numbers, emails and handles are hidden."), send);
    await load(); input.focus();
    this.timer = setInterval(() => { if (!log.isConnected) clearInterval(this.timer); else if (!document.hidden) load().catch(() => {}); }, 8000);
  },
};
const fmtShort = (d) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

let SUB = null; // [menu item, page] while a grouped page is open
// Results is the Overview page itself (the dock item opens it), so it gets no tab of its own.
function render(node) {
  if (SUB) {
    const [parent, cur] = SUB;
    polish(node);
    const tabs = el("nav", { class: "sub-tabs", "aria-label": "In this section" }, GROUPS[parent].filter(([k]) => k !== "results").map(([k, label]) =>
      el("button", { type: "button", class: k === cur ? "on" : "", "aria-current": k === cur ? "page" : undefined, onclick: () => go(k) }, label)));
    node = el("div", { class: "sub-page" }, tabs, node);
  }
  show("main", node);
}
// Until an organiser approves the account, only these pages work (the others need an active account).
const PENDING_PAGES = new Set(["profile", "notifications"]);
const go = safe(async (key) => {
  if (ME && ME.status !== "active" && !PENDING_PAGES.has(key)) key = "profile";
  if (GROUPS[key]) key = GROUPS[key][0][0];
  const page = await views[key]();
  SUB = PARENT[key] ? [PARENT[key], key] : null;
  render(page);
});

(async () => {
  ME = await Liwa.boot("business");
  if (!ME) return;
  const banner = statusBanner(ME);
  if (banner) show("banner", banner);
  const bar = nav(ME.status === "active" ? SECTIONS : [["profile", "Profile"], ["notifications", "Notifications"]], go);
  show("nav", bar);
  if (ME.status === "active") Chat.setup();
  go(bar.dataset.start);
})();
