"use strict";

// Shared by b.js and calendar.js: labels and the fallback picture for a producer with no photo.
const MP = {
  CATEGORIES: [["", "All"], ["date_grower", "Date growers"], ["farm", "Farms"], ["food", "Food & kitchens"],
               ["crafts", "Crafts"], ["family_business", "Family businesses"], ["tour_guide", "Tour guides"],
               ["experience", "Experiences"], ["other", "Other"]],
  TOPICS: { farming: "Farming", dates: "Dates", water: "Water & falaj", crafts: "Crafts",
            family_history: "Family history", camels: "Camels", falconry: "Falconry", food: "Food", other: "Other" },
  // A heritage story card. withBusiness: show which producer it's about (on the Stories page).
  storyCard(s, withBusiness) {
    const told = new Date(s.told_on + "T00:00:00").toLocaleDateString([], { month: "long", year: "numeric" });
    return el("article", { class: "st-card" },
      withBusiness ? el("a", { class: "st-biz", href: `/b/${s.business.id}` },
        el("img", { src: MP.art(s.business), alt: "" }),
        el("span", {}, el("b", {}, s.business.name_en || s.business.name_ar),
          el("small", {}, [MP.label(s.business.category), MP.label(s.business.area)].filter(Boolean).join(" · ")))) : null,
      s.notes_en ? el("blockquote", { class: "st-quote" }, s.notes_en) : null,
      el("footer", { class: "st-foot" },
        el("span", {}, `Recorded by ${s.creator_first_name} · ${told}`),
        el("span", { class: "st-topics" }, s.heritage_topics.map((t) => el("i", {}, MP.TOPICS[t] || MP.label(t))))));
  },
  label(v) { return v ? v.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : ""; },
  art(b) {
    if (b.cover_url) return b.cover_url;
    if (b.logo_url) return b.logo_url;
    const byCat = { farm: "ch-farms", date_grower: "ch-farms", crafts: "ch-crafts", tour_guide: "ch-desert",
                    experience: "ch-desert", food: "ch-stories", family_business: "ch-stories" };
    return `/img/${byCat[b.category] || "ch-festival"}.jpg`;
  },
  levelText(t) {
    const off = Number(t.discount_percent);
    return `${t.name_en || t.name_ar}${off > 0 ? ` · ${off}% off events` : ""}`;
  },
  price(p) { return `${p.price_aed} AED${p.unit ? " / " + p.unit : ""}`; },
  async toggleSave(b, btn, onChange) {
    const saving = !btn.classList.contains("on");
    await Liwa.call(saving ? "POST" : "DELETE", `/api/v1/public/passport/saved/${encodeURIComponent(b.id)}`);
    MP.paintSave(btn, saving);
    if (onChange) onChange(saving);
  },
  paintSave(btn, on) {
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.textContent = on ? "♥ Saved" : "♡ Save";
  },
};
