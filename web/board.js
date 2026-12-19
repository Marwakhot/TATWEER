// The student desktop: a 2000s-style screen. Section icons open their page in a window (creator.js);
// the other windows (photo, media player, copy progress, to-do note, Al Dhafra weather) can be dragged,
// closed and reopened from their file icons.
"use strict";

// ------------------------------------------------------------------ icons: flat fills, thick black outlines
const ICON_SVG = {
  folder: `<path d="M6 14h17l5 6h30v32H6z" fill="#f5c542"/><path d="M6 24h52v28H6z" fill="#ffdf6e"/>`,
  folderOpen: `<path d="M6 12h17l5 6h28v12H6z" fill="#f5c542"/>
    <rect x="15" y="10" width="22" height="18" fill="#fff" transform="rotate(-9 26 19)"/><path d="M18 24l5-6 4 4 3-3 4 5" transform="rotate(-9 26 19)"/>
    <rect x="28" y="12" width="20" height="16" fill="#8fd3e8" transform="rotate(7 38 20)"/>
    <path d="M12 28h48l-8 24H4z" fill="#ffdf6e"/>`,
  computer: `<rect x="10" y="6" width="44" height="34" rx="2" fill="#efe6cf"/><rect x="15" y="11" width="34" height="24" fill="#4a86e8"/>
    <path d="M15 29q8-6 17 0t17-2v8H15z" fill="#ffd23f"/><circle cx="41" cy="17" r="3" fill="#fff4c2"/>
    <rect x="6" y="44" width="52" height="14" rx="2" fill="#efe6cf"/><circle cx="13" cy="51" r="1.6" fill="#000"/><circle cx="19" cy="51" r="1.6" fill="#000"/><path d="M36 51h15"/>`,
  notepad: `<path d="M14 6h26l12 12v40H14z" fill="#fff8e1"/><path d="M40 6v12h12"/>
    <rect x="19" y="14" width="12" height="14" fill="#4a86e8"/><circle cx="25" cy="19" r="3" fill="#fff8e1"/><path d="M20 28q5-6 10 0" fill="#fff8e1"/>
    <path d="M34 22h12M34 27h12M19 35h27M19 41h27M19 47h20"/>`,
  envelope: `<path d="M6 26L32 8l26 18" fill="#efe6cf"/><rect x="15" y="12" width="34" height="26" fill="#fff"/><path d="M20 19h24M20 24h24M20 29h16"/>
    <path d="M6 26l26 18 26-18v30H6z" fill="#fff8e1"/><path d="M6 56l20-16M58 56L38 40"/>`,
  picture: `<path d="M12 6h28l12 12v40H12z" fill="#fff8e1"/><path d="M40 6v12h12"/>
    <rect x="17" y="24" width="30" height="24" fill="#8fd3e8"/><circle cx="39" cy="31" r="3.5" fill="#ffd23f"/><path d="M17 43q8-8 15-2t15-3v10H17z" fill="#f2a900"/>`,
  video: `<path d="M12 6h28l12 12v40H12z" fill="#fff8e1"/><path d="M40 6v12h12"/>
    <circle cx="32" cy="37" r="12" fill="#ff5a4a"/><path d="M28 31l10 6-10 6z" fill="#fff"/>`,
  trash: `<rect x="12" y="12" width="40" height="7" rx="1" fill="#5b8def"/><path d="M26 12V8h12v4"/><path d="M16 19h32l-3 37H19z" fill="#5b8def"/><path d="M26 25v25M32 25v25M38 25v25"/>`,
};
const svgIcon = (name, cls = "desk-svg") => {
  const s = el("span", { class: cls, "aria-hidden": "true" });
  s.innerHTML = `<svg viewBox="0 0 64 64" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${ICON_SVG[name]}</svg>`;
  return s;
};

// [section key or window key, icon, label, column]. Section keys open a page; the others reopen a desktop window.
const DESK_ICONS = () => [
  ["collabs", "folder", t("My work", "أعمالي"), "left"],
  ["gigs", "computer", t("Explore", "استكشف"), "left"],
  ["creators", "folderOpen", t("Creators", "المبدعون"), "left"],
  ["win:photo", "picture", "moreeb_dune.jpg", "left"],
  ["profile", "notepad", t("Profile", "الملف"), "right"],
  ["messages", "envelope", t("Messages", "الرسائل"), "right"],
  ["win:player", "video", "camel_race.mp4", "right"],
  ["win:trash", "trash", t("Recycle Bin", "سلة المحذوفات"), "right"],
];

// ------------------------------------------------------------------ pixel photos: a photo drawn small with a reduced palette
function pixelPhoto(src, cols = 80) {
  const c = el("canvas", { class: "win-photo", width: cols, height: Math.round(cols * 0.6) });
  const img = new Image();
  img.onload = () => {
    const h = Math.round(cols * 0.6), x = c.getContext("2d");
    // crop the middle of the photo to the canvas shape
    const ratio = img.naturalWidth / img.naturalHeight, sw = ratio > cols / h ? img.naturalHeight * cols / h : img.naturalWidth;
    const sh = sw * h / cols;
    x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, cols, h);
    const d = x.getImageData(0, 0, cols, h);
    for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = Math.round(d.data[i + k] / 51) * 51;
    x.putImageData(d, 0, 0);
  };
  img.src = src;
  return c;
}

// ------------------------------------------------------------------ windows
let WIN_Z = 10;
const front = (w) => { w.style.zIndex = ++WIN_Z; };

function deskWin(key, title, tone, place, delay, ...body) {
  const w = el("div", { class: `win tone-${tone}`, "data-win": key, role: "dialog", "aria-label": title, onpointerdown: () => front(w) });
  // set through the DOM: the page's Content Security Policy blocks style attributes
  Object.assign(w.style, place);
  w.style.setProperty("--d", delay + "s");
  const bar = el("div", { class: "win-bar" }, el("span", { class: "win-title" }, title),
    el("span", { class: "win-btns" },
      el("button", { type: "button", class: "win-btn", "aria-label": t("Minimise", "تصغير"), onclick: () => { w.hidden = true; } }, "_"),
      el("button", { type: "button", class: "win-btn", "aria-label": t("Close", "إغلاق"), onclick: () => { w.hidden = true; } }, "×")));
  // drag by the title bar
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const desk = w.parentElement.getBoundingClientRect(), r = w.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => {
      w.style.left = Math.max(0, Math.min(desk.width - 80, ev.clientX - desk.left - dx)) + "px";
      w.style.top = Math.max(0, Math.min(desk.height - 40, ev.clientY - desk.top - dy)) + "px";
    };
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", up);
  });
  w.append(bar, el("div", { class: "win-body" }, ...body));
  return w;
}

function reopen(key) {
  const w = document.querySelector(`.win[data-win="${key}"]`);
  if (!w) return;
  w.hidden = false; w.classList.add("opened"); w.style.setProperty("--d", "0s"); front(w);
}

// Pixel art for the desert scene: one string per row, "#" is a filled pixel.
const PIXEL_CAMEL = [
  "............##..",
  "...........####.",
  "....##.....##...",
  "...####....##...",
  "..#######.###...",
  ".###########....",
  ".##########.....",
  ".#.#....#.#.....",
  ".#.#....#.#.....",
  ".#.#....#.#.....",
];
const PIXEL_PALM = [
  "..##.##..",
  ".#######.",
  "###.#.###",
  "#...#...#",
  "....#....",
  "....#....",
  "....##...",
  "....##...",
  "...##....",
  "...##....",
  "...##....",
  "..####...",
];
function pixelArt(rows, cls) {
  const ns = "http://www.w3.org/2000/svg", box = el("span", { class: cls, "aria-hidden": "true" }), svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${rows[0].length} ${rows.length}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== "#") return;
    const r = document.createElementNS(ns, "rect");
    r.setAttribute("x", x); r.setAttribute("y", y); r.setAttribute("width", 1); r.setAttribute("height", 1);
    svg.append(r);
  }));
  box.append(svg);
  return box;
}

function playerBody() {
  const box = el("div", { class: "win-player" });
  const play = el("button", { type: "button", class: "win-ctl play", "aria-label": t("Play", "تشغيل"),
    onclick: () => { const on = box.classList.toggle("playing"); play.textContent = on ? "❚❚" : "▶"; } }, "▶");
  box.append(
    el("div", { class: "win-screen" }, pixelPhoto("/img/heritage-camels.jpg", 72)),
    el("div", { class: "win-track" }, el("i")),
    el("div", { class: "win-ctls" }, el("button", { type: "button", class: "win-ctl", "aria-label": t("Back", "رجوع") }, "◀◀"), play,
      el("button", { type: "button", class: "win-ctl", "aria-label": t("Forward", "تقديم") }, "▶▶")));
  return box;
}

function copyBody() {
  return el("div", { class: "win-copy" },
    el("div", { class: "win-copy-row" }, svgIcon("folderOpen", "win-mini"), el("span", { class: "win-flying" }, svgIcon("picture", "win-mini")), svgIcon("folder", "win-mini")),
    el("p", { class: "win-mono" }, "From C:\\Rawi\\Festival_2026", el("br"), "to D:\\Dhafra\\Students"),
    el("div", { class: "win-bar-prog" }, el("i")));
}

function notesBody() {
  const item = (text, done) => el("label", { class: "win-check" }, el("input", { type: "checkbox", checked: done }), el("span", {}, text));
  const box = el("div", { class: "win-notes" }, el("p", { class: "win-dim" }, t("Loading…", "جارٍ التحميل…")));
  // the student's real next steps: gig invites waiting on them, then each collaboration's next step
  Promise.all([Rawi.get(`${C}/applications`), Rawi.get(`${C}/collaborations`)]).then(([apps, collabs]) => {
    const todo = apps.filter((a) => a.status === "pending" && a.initiated_by === "business")
      .map((a) => t(`Reply to ${bizName(a.business)}'s gig invite`, `رد على دعوة ${bizName(a.business)}`));
    for (const c of collabs) { const n = nextFor(c); if (n) todo.push(n); }
    box.replaceChildren(...(todo.length ? todo.slice(0, 5).map((x) => item(x, false))
      : [el("p", { class: "win-dim" }, t("Nothing to do right now.", "لا شيء مطلوب الآن."))]));
  }).catch(() => box.replaceChildren(el("p", { class: "win-dim" }, t("Couldn't load your to-dos.", "تعذر تحميل المهام."))));
  return box;
}

function weatherBody() {
  const time = el("b", { class: "win-time" });
  const tick = () => { time.textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" }); };
  tick(); setInterval(tick, 30000);
  return el("div", { class: "win-weather" },
    el("span", { class: "uae-flag", "aria-label": t("UAE flag", "علم الإمارات") }, el("i"), el("i"), el("i"), el("i")),
    el("div", {}, el("p", { class: "win-big" }, "38°C ", el("span", { class: "win-sun", "aria-hidden": "true" })),
      el("p", {}, t("Liwa Oasis · Sunny", "واحة ليوا · مشمس")), el("p", { class: "win-dim" }, t("Wind: light sand · ", "الرياح: رمل خفيف · "), time)));
}

// a dialog button that closes the window it sits in
const closeBtn = (text) => el("button", { type: "button", class: "win-push", onclick: (e) => { e.currentTarget.closest(".win").hidden = true; } }, text);

// this month in Dubai time, today marked
function calendarBody() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", year: "numeric", month: "numeric", day: "numeric" })
    .formatToParts(new Date()).map((x) => [x.type, Number(x.value)]));
  const { year: y, month: m, day: today } = parts;
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const name = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const cells = [..."SMTWTFS"].map((d) => el("b", {}, d));
  for (let i = 0; i < lead; i++) cells.push(el("span"));
  for (let d = 1; d <= days; d++) cells.push(el("span", { class: d === today ? "today" : "" }, d));
  return el("div", { class: "win-cal" }, el("p", { class: "win-cal-month" }, name), el("div", { class: "win-cal-grid" }, cells),
    el("p", { class: "win-dim" }, t("Winter is festival season in Al Dhafra", "الشتاء موسم المهرجانات في الظفرة")));
}

function certBody() {
  return el("div", { class: "win-cert" },
    el("div", { class: "win-cert-row" }, svgIcon("notepad", "win-mini"),
      el("div", {}, el("p", {}, "volunteer_certificate.pdf"), el("p", { class: "win-dim" }, t("12 of 20 volunteer hours", "12 من 20 ساعة تطوع")))),
    el("div", { class: "win-bar-prog static" }, el("i")),
    el("p", { class: "win-dim" }, t("Time left: 8 hours of volunteering", "الوقت المتبقي: 8 ساعات تطوع")),
    el("div", { class: "win-push-row" }, closeBtn(t("Cancel", "إلغاء"))));
}

function warnBody() {
  return el("div", { class: "win-warn" },
    el("div", { class: "win-warn-row" }, el("span", { class: "win-warn-icon", "aria-hidden": "true" }, "!"),
      el("p", {}, t("Sandstorm approaching Liwa. Save your work, cover your camera and stay hydrated.", "عاصفة رملية تقترب من ليوا. احفظ عملك وغطِّ كاميرتك واشرب الماء."))),
    el("div", { class: "win-push-row" }, closeBtn("OK"), closeBtn(t("Cancel", "إلغاء"))));
}

// ------------------------------------------------------------------ menu bar extras (added once)
function menuBar() {
  const top = document.querySelector(".topbar");
  if (!top || top.querySelector(".desk-menu")) return;
  top.querySelector(".brand-mark")?.after(el("nav", { class: "desk-menu", "aria-hidden": "true" },
    el("span", {}, "File"), el("span", {}, "Edit"), el("span", {}, "View"), el("span", {}, "Help")));
  const clock = el("span", { class: "desk-clock" });
  const tick = () => {
    const d = new Date();
    clock.textContent = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "Asia/Dubai" }).toUpperCase() + "  " +
      d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" });
  };
  tick(); setInterval(tick, 30000);
  top.querySelector(".y-top")?.prepend(clock);
}

function boardView() {
  // Arriving from the student card (enter.js): the dark-room flag is no longer used, so clear it.
  const root = document.documentElement;
  delete root.dataset.arrival;
  root.classList.remove("dark-room");
  menuBar();

  const icon = ([key, name, text]) => key.startsWith("win:")
    ? el("button", { type: "button", class: "desk-icon", onclick: () => reopen(key.slice(4)) }, svgIcon(name), el("span", { class: "desk-label" }, text))
    : el("a", { class: "desk-icon board-hot", href: "#" + key, "aria-label": text }, svgIcon(name), el("span", { class: "desk-label" }, text));
  const icons = DESK_ICONS();
  const first = (PROFILE?.full_name || "").split(/\s+/)[0] || t("friend", "صديقي");

  const trash = deskWin("trash", t("Recycle Bin", "سلة المحذوفات"), "blue", { left: "calc(50% - 150px)", top: "30%", width: "300px" }, 0,
    el("p", {}, t("0 items. Only sand in here.", "0 عناصر. لا شيء هنا سوى الرمل.")));
  trash.hidden = true;

  return el("section", { class: "board desk", "aria-label": t("Desktop: pick an icon to open that page", "سطح المكتب: اختر أيقونة لفتح الصفحة") },
    el("div", { class: "desk-sun", "aria-hidden": "true" }),
    el("div", { class: "desk-dunes", "aria-hidden": "true" }),
    pixelArt(PIXEL_PALM, "desk-palm"),
    pixelArt(PIXEL_CAMEL, "desk-camel"),
    el("div", { class: "desk-col desk-left" }, icons.filter((i) => i[3] === "left").map(icon)),
    el("div", { class: "desk-col desk-right" }, icons.filter((i) => i[3] === "right").map(icon)),
    deskWin("photo", "moreeb_dune.jpg", "teal", { left: "15%", top: "5%", width: "300px" }, 1.3,
      pixelPhoto("/img/rub-sunset.jpg"), el("p", { class: "win-cap" }, t("Moreeb Dune, Liwa · one of the tallest dunes on Earth", "تل مرعب، ليوا"))),
    deskWin("weather", t("Al Dhafra, UAE", "الظفرة، الإمارات"), "yellow", { left: "43%", top: "4%", width: "250px" }, 1.5, weatherBody()),
    deskWin("cert", t("Downloading…", "جارٍ التنزيل…"), "teal", { left: "66%", top: "3%", width: "260px" }, 1.6, certBody()),
    deskWin("notes", "to_do.txt", "blue", { left: "64%", top: "27%", width: "250px" }, 1.7, notesBody()),
    deskWin("copy", t("Copying files…", "جارٍ النسخ…"), "coral", { left: "16%", top: "56%", width: "310px" }, 1.9, copyBody()),
    deskWin("calendar", t("Date and Time", "التاريخ والوقت"), "yellow", { left: "38%", top: "55%", width: "220px" }, 2.0, calendarBody()),
    deskWin("player", t("Media Player · camel_race.mp4", "مشغل الوسائط"), "coral", { left: "57%", top: "64%", width: "300px" }, 2.1, playerBody()),
    deskWin("welcome", t("Welcome", "أهلاً"), "red", { left: "calc(50% - 170px)", top: "33%", width: "340px" }, 2.4,
      el("p", {}, t(`Welcome back, ${first}. Open a folder to see your gigs, volunteer hours and messages.`, `أهلاً بعودتك يا ${first}. افتح مجلداً لترى مهامك وساعات تطوعك ورسائلك.`)),
      el("button", { type: "button", class: "desk-ok", onclick: (e) => { e.currentTarget.closest(".win").hidden = true; } }, "OK")),
    // a warning that interrupts a few seconds later, like the real thing
    deskWin("warn", t("Warning", "تحذير"), "red", { left: "calc(50% - 160px)", top: "16%", width: "320px" }, 5, warnBody()),
    trash);
}
