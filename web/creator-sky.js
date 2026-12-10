// The night behind the young creators portal: a starry sky over dark dunes, to match the intro and login page.
"use strict";
(() => {
  const canvas = document.getElementById("sky"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Same stars every time, so the sky doesn't jump when the window is resized.
  function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  // Dunes, far to near: [height of the crest, how tall the waves are, wave offset, sand colour, light on the crest]
  const DUNES = [[0.70, 0.045, 0.4, "#4a2c18", 0.45], [0.79, 0.055, 2.6, "#33200f", 0.5], [0.90, 0.045, 4.4, "#1c110a", 0.5]];

  function dune(W, H, [at, tall, shift, sand, light]) {
    const y = (x) => H * (at + tall * Math.sin(shift + (x / W) * 3.6) + tall * 0.45 * Math.sin(shift * 2 + (x / W) * 8.2));
    const line = () => { ctx.beginPath(); ctx.moveTo(0, y(0)); for (let x = 6; x <= W + 6; x += 6) ctx.lineTo(x, y(x)); };
    line(); ctx.lineTo(W + 6, H); ctx.lineTo(0, H); ctx.closePath();
    const body = ctx.createLinearGradient(0, H * (at - tall * 1.5), 0, H);
    body.addColorStop(0, sand); body.addColorStop(1, "#0d0806");
    ctx.fillStyle = body; ctx.fill();
    line();
    const rim = ctx.createLinearGradient(0, 0, W, 0);
    rim.addColorStop(0, "rgba(255,190,120,0)"); rim.addColorStop(0.62, `rgba(255,190,120,${light})`); rim.addColorStop(1, "rgba(255,190,120,0)");
    ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function paint() {
    const W = innerWidth, H = innerHeight, ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#030306"); sky.addColorStop(0.45, "#0a080d"); sky.addColorStop(0.72, "#2b170e"); sky.addColorStop(1, "#0d0806");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    const roll = dice(4242);
    for (let i = 0, n = Math.round((W * H) / 3200); i < n; i++) {
      const x = roll() * W, y = roll() * H * 0.72, big = roll() < 0.06, r = big ? 0.9 + roll() * 0.6 : 0.3 + roll() * 0.5;
      ctx.globalAlpha = (0.25 + roll() * 0.65) * (1 - (y / (H * 0.72)) * 0.6);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const d of DUNES) dune(W, H, d);
  }

  // A few brighter stars that twinkle.
  const roll = dice(77), holder = canvas.parentElement;
  for (let i = 0; i < 26 && !still; i++) {
    const s = document.createElement("i");
    s.style.left = roll() * 100 + "%"; s.style.top = roll() * 60 + "%";
    s.style.animationDuration = 2.5 + roll() * 4 + "s"; s.style.animationDelay = -roll() * 6 + "s";
    holder.append(s);
  }

  let wait;
  addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(paint, 120); });
  paint();
})();
