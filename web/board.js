// The student board: the bulletin-board picture is the home page. Each flyer is a link to a section of the portal.
"use strict";

// [section key, flyer class, pointer text]
const BOARD_SPOTS = () => [
  ["collabs", "spot-collabs", t("My work", "أعمالي")],     // volunteer tracker receipt
  ["gigs", "spot-gigs", t("Explore", "استكشف")],           // calendar box: events, gigs, internships
  ["creators", "spot-creators", t("Creators", "المبدعون")], // "Meet the creators" photo
  ["profile", "spot-profile", t("Profile", "الملف")],      // student ambassador ID card
  ["messages", "spot-messages", t("Messages", "الرسائل")], // the green DHAFRA sign
];

// Dust hanging in the sunlight: a few drifting motes, placed at random.
function dust() {
  const box = el("div", { class: "board-dust", "aria-hidden": "true" });
  for (let i = 0; i < 22; i++) {
    const m = el("i", { class: "mote" });
    m.style.setProperty("--x", (Math.random() * 100).toFixed(1) + "%");
    m.style.setProperty("--y", (Math.random() * 100).toFixed(1) + "%");
    m.style.setProperty("--s", (2 + Math.random() * 3).toFixed(1) + "px");
    m.style.setProperty("--d", (7 + Math.random() * 9).toFixed(1) + "s");
    m.style.setProperty("--dl", (-Math.random() * 14).toFixed(1) + "s");
    box.append(m);
  }
  return box;
}

function boardView() {
  const picture = () => el("img", { class: "board-base", src: "/img/board.jpg", alt: "", draggable: "false" });
  const spots = BOARD_SPOTS();
  // Arriving from the student card (enter.js): the room is dark, and the light comes in through the window.
  // This happens once; the flag is taken here so later visits to the board do not repeat it.
  const root = document.documentElement;
  const fromDark = root.dataset.arrival === "dark";
  delete root.dataset.arrival;
  if (fromDark) setTimeout(() => root.classList.remove("dark-room"), 6200);
  return el("section", { class: "board", "aria-label": t("Your board: pick a flyer to open that page", "لوحتك: اختر بطاقة لفتح الصفحة") },
    el("div", { class: "board-stage" + (fromDark ? " dark-in" : "") },
      picture(),
      el("div", { class: "board-warm", "aria-hidden": "true" }),
      el("div", { class: "board-light", "aria-hidden": "true" }),
      el("div", { class: "board-sweep", "aria-hidden": "true" }),
      dust(),
      el("div", { class: "board-vignette", "aria-hidden": "true" }),
      ...spots.map(([, cls]) => el("img", { class: `board-lit ${cls}`, src: "/img/board.jpg", alt: "", draggable: "false", "aria-hidden": "true" })),
      ...spots.flatMap(([key, cls, text]) => [
        el("a", { class: `board-hot ${cls}`, href: "#" + key, "aria-label": text },
          el("span", { class: "board-frame", "aria-hidden": "true" })),
        el("span", { class: `board-tag ${cls}${cls === "spot-creators" ? " up" : ""}`, "aria-hidden": "true" }, text),
      ])));
}
