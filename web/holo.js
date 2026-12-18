"use strict";
// Holographic ID card (after the "holo" skill): CSS 3D tilt, a foil that lags the card (0.16 vs 0.09 followers),
// a slow two-rate drift when untouched, eased pick-up/release, a flick on leave, glare + sheen, and a duotone
// tile that flips polarity past a tilt. Everything is CSS reading custom properties written once per frame.
function holoCard({ title, line, rows = [], initial = "?" }) {
  const MAX = 14;
  const root = el("div", { class: "holo-stage" });
  const card = el("div", { class: "holo-card" },
    el("div", { class: "holo-print" }),
    el("div", { class: "holo-foil f1" }), el("div", { class: "holo-foil f2" }), el("div", { class: "holo-foil f3" }),
    el("div", { class: "holo-grain" }), el("div", { class: "holo-glare" }), el("div", { class: "holo-sheen" }),
    el("div", { class: "holo-content" },
      el("div", { class: "holo-top" },
        el("div", {}, el("p", { class: "holo-kicker" }, "LIWA 2026 · MAKER"), el("h3", { class: "holo-title" }, title), el("p", { class: "holo-line" }, line)),
        el("div", { class: "holo-tile" }, el("span", { class: "pos" }, initial), el("span", { class: "neg" }, initial))),
      el("dl", { class: "holo-rows" }, rows.filter(([, v]) => v).map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))))));
  root.append(card);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return root;

  let tx = 0, ty = 0, cx = 0, cy = 0, fx = 0, fy = 0, mix = 0, mixTo = 0, px = 0, py = 0, kx = 0, ky = 0, lx = 0, ly = 0, vx = 0, vy = 0;
  const t0 = performance.now();
  root.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    vx = nx - lx; vy = ny - ly; lx = nx; ly = ny; px = nx; py = ny; mixTo = 1;
  });
  root.addEventListener("pointerleave", () => { mixTo = 0; kx = vx * 40; ky = vy * 40; });
  const ease = (a) => a * a * (3 - 2 * a);
  const tick = (now) => {
    if (!root.isConnected) return;
    const t = (now - t0) / 1000;
    mix += (mixTo - mix) * 0.06;                                   // ~1s eased hand-over between drift and pointer
    const dx = Math.sin(t * 0.37) * 0.55, dy = Math.cos(t * 0.23) * 0.45, m = ease(Math.min(1, Math.max(0, mix)));
    kx *= 0.9; ky *= 0.9;                                          // decaying flick on release
    tx = (dx * (1 - m) + px * m) + kx * 0.05; ty = (dy * (1 - m) + py * m) + ky * 0.05;
    cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;                // card follower
    fx += (tx - fx) * 0.09; fy += (ty - fy) * 0.09;                // foil follower, arrives late
    const s = card.style, off = Math.min(1, Math.hypot(fx, fy));
    s.setProperty("--rx", `${(-cy * MAX).toFixed(2)}deg`); s.setProperty("--ry", `${(cx * MAX).toFixed(2)}deg`);
    s.setProperty("--fx", `${(fx * 60).toFixed(1)}%`); s.setProperty("--fy", `${(fy * 60).toFixed(1)}%`);
    s.setProperty("--bloom", (0.25 + off * 0.6).toFixed(3));
    s.setProperty("--gx", `${(50 + cx * 50).toFixed(1)}%`); s.setProperty("--gy", `${(50 + cy * 50).toFixed(1)}%`);
    s.setProperty("--flip", `${Math.max(0, Math.min(100, (cx * MAX - 4) * 12)).toFixed(1)}%`);   // tile polarity sweep past ~4deg
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return root;
}
