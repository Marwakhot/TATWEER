"use strict";

// The student home banner: a jigsaw of an Al Dhafra herder in the desert with one piece missing. The missing piece,
// a young Emirati, waits beside the picture; clicking it (or "Fill the gap") slides it home and the picture is whole.
// Everything is drawn as SVG from the one photo, so the cut-out and the gap always match exactly.
function heritagePuzzle({ firstName, profileHref }) {
  const NS = "http://www.w3.org/2000/svg", IMG = "/img/heritage-camels.jpg";
  const S = 72, COLS = 15, ROWS = 10, W = COLS * S, H = ROWS * S;       // the photo is 1080 × 720
  // the gap: the boy (columns 7–8, rows 4–9) and two neighbouring pieces, so the hole has a ragged edge
  const CLUSTER = [[7, 4], [8, 4], [7, 5], [8, 5], [9, 5], [6, 6], [7, 6], [8, 6], [7, 7], [8, 7], [7, 8], [8, 8], [7, 9], [8, 9]];
  const inCluster = (c, r) => CLUSTER.some(([x, y]) => x === c && y === r);
  const svg = (tag, attrs = {}, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };

  // Every shared edge gets one tab, pointing one way or the other; a fixed seed keeps the cut the same on every visit.
  let seed = 20261210;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const HT = Array.from({ length: ROWS + 1 }, () => Array.from({ length: COLS }, () => (rnd() < 0.5 ? 1 : -1)));
  const VT = Array.from({ length: ROWS }, () => Array.from({ length: COLS + 1 }, () => (rnd() < 0.5 ? 1 : -1)));
  // one tab as four curves; (along the edge, out from it) as fractions of a piece. Symmetric, so either direction
  // of travel draws the same curve and neighbouring pieces fit.
  const TAB = [[0.30, 0, 0.42, -0.02, 0.40, 0.08], [0.37, 0.18, 0.43, 0.27, 0.50, 0.27],
               [0.57, 0.27, 0.63, 0.18, 0.60, 0.08], [0.58, -0.02, 0.70, 0, 1, 0]];
  const edge = (ax, ay, bx, by, nx, ny) => {
    if (!nx && !ny) return ` L${bx} ${by}`;
    const pt = (u, w) => `${(ax + (bx - ax) * u + nx * w * S).toFixed(1)} ${(ay + (by - ay) * u + ny * w * S).toFixed(1)}`;
    return TAB.map((s) => ` C${pt(s[0], s[1])} ${pt(s[2], s[3])} ${pt(s[4], s[5])}`).join("");
  };
  const top = (c, r) => edge(c * S, r * S, (c + 1) * S, r * S, 0, r > 0 ? HT[r][c] : 0);
  const right = (c, r) => edge((c + 1) * S, r * S, (c + 1) * S, (r + 1) * S, c < COLS - 1 ? VT[r][c + 1] : 0, 0);
  const bottom = (c, r) => edge((c + 1) * S, (r + 1) * S, c * S, (r + 1) * S, 0, r < ROWS - 1 ? HT[r + 1][c] : 0);
  const left = (c, r) => edge(c * S, (r + 1) * S, c * S, r * S, c > 0 ? VT[r][c] : 0, 0);
  const piece = (c, r) => `M${c * S} ${r * S}${top(c, r)}${right(c, r)}${bottom(c, r)}${left(c, r)} Z`;

  // all the cuts across the picture
  let cuts = "";
  for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) cuts += `M${c * S} ${r * S}${edge(c * S, r * S, (c + 1) * S, r * S, 0, HT[r][c])}`;
  for (let c = 1; c < COLS; c++) for (let r = 0; r < ROWS; r++) cuts += `M${c * S} ${r * S}${edge(c * S, r * S, c * S, (r + 1) * S, VT[r][c], 0)}`;
  // the outline of the gap: only the edges between the cluster and the rest
  let rim = "";
  for (const [c, r] of CLUSTER) {
    if (!inCluster(c, r - 1)) rim += `M${c * S} ${r * S}${top(c, r)}`;
    if (!inCluster(c + 1, r)) rim += `M${(c + 1) * S} ${r * S}${right(c, r)}`;
    if (!inCluster(c, r + 1)) rim += `M${(c + 1) * S} ${(r + 1) * S}${bottom(c, r)}`;
    if (!inCluster(c - 1, r)) rim += `M${c * S} ${(r + 1) * S}${left(c, r)}`;
  }
  const shapes = () => CLUSTER.map(([c, r]) => svg("path", { d: piece(c, r) }));
  const photo = () => svg("image", { href: IMG, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "xMidYMid slice" });
  const cutLines = () => svg("g", { class: "pz-cuts" }, svg("path", { d: cuts, class: "pz-cut-dark" }), svg("path", { d: cuts, class: "pz-cut-light", transform: "translate(1.2 1.2)" }));

  // the picture with its gap
  const gap = svg("g", { class: "pz-gap" },
    svg("g", { class: "pz-gap-fill" }, ...shapes()),
    svg("g", { "clip-path": "url(#pz-gap-clip)" }, svg("path", { d: rim, class: "pz-gap-shade" })),
    svg("path", { d: rim, class: "pz-rim" }));
  const board = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "pz-board", role: "img",
                             "aria-label": "A herder and his camels in the snow-dusted desert of Al Dhafra, as a jigsaw with one piece missing" },
    svg("defs", {}, svg("clipPath", { id: "pz-gap-clip" }, ...shapes()),
      svg("filter", { id: "pz-soft", x: "-20%", y: "-20%", width: "140%", height: "140%" }, svg("feGaussianBlur", { stdDeviation: "6" }))),
    photo(), cutLines(), gap);

  // the loose piece, drawn at the same scale as the picture so it fits its gap exactly
  const cs = CLUSTER.map(([c]) => c), rs = CLUSTER.map(([, r]) => r), pad = 0.3 * S;
  const vx = Math.min(...cs) * S - pad, vy = Math.min(...rs) * S - pad;
  const vw = (Math.max(...cs) + 1) * S + pad - vx, vh = Math.min(H, (Math.max(...rs) + 1) * S + pad) - vy;
  const loose = svg("svg", { viewBox: `${vx} ${vy} ${vw} ${vh}`, class: "pz-piece-svg", "aria-hidden": "true" },
    svg("defs", {}, svg("clipPath", { id: "pz-piece-clip" }, ...shapes())),
    svg("g", { "clip-path": "url(#pz-piece-clip)" }, photo(), cutLines()),
    svg("path", { d: rim, class: "pz-piece-rim" }));
  const tilt = el("span", { class: "pz-tilt" }, loose);
  const holder = el("button", { type: "button", class: "pz-piece", "aria-label": t("Place the missing piece", "ضع القطعة الناقصة") }, tilt);

  const kicker = el("p", { class: "pz-kicker" }, t("(Liwa Festival · your chapter)", "(مهرجان ليوا · فصلك أنت)"));
  const headline = el("h2", { class: "pz-title" }, t("Step into the story.", "ادخل إلى الحكاية."));
  const body = el("p", { class: "pz-text" }, t(
    "Generations stood on this sand before you: herders, growers, storytellers. The picture isn't finished, and the missing piece is you. Come forward, take your place at the festival, and carry Al Dhafra into tomorrow.",
    "وقفت على هذه الرمال أجيال قبلك: رعاة ومزارعون ورواة. الصورة لم تكتمل بعد، والقطعة الناقصة هي أنت. تقدّم، وخذ مكانك في المهرجان، واحمل الظفرة إلى الغد."));
  const named = el("p", { class: "pz-name" }, t(`${firstName}, this piece is yours.`, `${firstName}، هذه القطعة لك.`));
  const fill = el("button", { type: "button", class: "pz-btn" }, t("Fill the gap", "أكمل الصورة"));
  const cta = el("a", { class: "pill-link pz-link", href: profileHref }, t("View my profile", "ملفي الشخصي"), el("span", {}, "→"));

  const root = el("section", { class: "pz", "aria-label": t("Your place in the story", "مكانك في الحكاية") },
    el("div", { class: "pz-copy" }, kicker, headline, body, named, el("div", { class: "pz-actions" }, fill, cta)),
    el("div", { class: "pz-stage" }, board),
    holder);

  // keep the loose piece the same size as its gap, whatever the screen
  const fit = () => { if (!root.classList.contains("done")) loose.style.width = `${(vw / W) * board.getBoundingClientRect().width}px`; };
  new ResizeObserver(fit).observe(board);

  let placing = false;
  const place = () => {
    if (placing || root.classList.contains("done")) return;
    placing = true;
    fit();
    const b = board.getBoundingClientRect(), k = b.width / W, h = holder.getBoundingClientRect();
    holder.style.setProperty("--pz-x", `${b.left + vx * k - h.left}px`);
    holder.style.setProperty("--pz-y", `${b.top + vy * k - h.top}px`);
    root.classList.add("placing");
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      root.classList.remove("placing"); root.classList.add("done");
      headline.textContent = t("The picture is whole.", "اكتملت الصورة.");
      named.textContent = t(`Welcome home, ${firstName}. Now tell its story.`, `أهلاً بك في مكانك يا ${firstName}. والآن احكِ حكايتها.`);
      fill.remove();
    };
    holder.addEventListener("transitionend", (e) => { if (e.target === holder) finish(); });
    setTimeout(finish, 1300);   // also when motion is reduced and nothing animates
  };
  holder.addEventListener("click", place);
  fill.addEventListener("click", place);
  return root;
}
