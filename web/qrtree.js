"use strict";

// Rawi's palm-garden QR: the stall's live QR code is laid out as a raised plot of sand blocks, seen in isometric
// 3D, with a Liwa date palm growing out of it and desert grass around the edge. Tap it and the camera turns and
// flattens to a straight top-down view, the palm and grass fade away, and what is left is a plain, scannable QR.
// Tap again to bring the garden back. Pure 2D canvas, no libraries (the site's CSP only allows its own scripts).
const QrTree = (() => {
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const C = {
    ink: "#15120f", paper: "#fffdf8", sandTop: "#d9b98a", sandL: "#b8915e", sandR: "#9c7748",
    tile: "#f1e4cc", tileLine: "rgba(120,90,50,.14)", slabL: "#c9b08a", slabR: "#a88d66",
    trunk: "#7a5232", trunkDark: "#5a3a22", frond: "#4f8a3c", frondDark: "#2f6128", date: "#e2862f", dateDark: "#b5561c",
    grass: ["#7fae4c", "#9cc35a", "#c9a85a"], red: "#e8262a",
  };

  // Read the module matrix out of the QR PNG: find the top-left finder (7 modules), measure, then sample centres.
  function readMatrix(img) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const { data, width: w, height: h } = g.getImageData(0, 0, c.width, c.height);
    const dark = (x, y) => data[(y * w + x) * 4] < 128;
    let x0 = -1, y0 = -1;
    for (let y = 0; y < h && x0 < 0; y++) for (let x = 0; x < w; x++) if (dark(x, y)) { x0 = x; y0 = y; break; }
    if (x0 < 0) return null;
    let run = 0; while (x0 + run < w && dark(x0 + run, y0)) run++;
    const m = run / 7;
    let x1 = w - 1; while (x1 > x0 && !dark(x1, y0)) x1--;
    const n = Math.round((x1 - x0 + 1) / m);
    const out = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let q = 0; q < n; q++) row.push(dark(Math.floor(x0 + (q + 0.5) * m), Math.floor(y0 + (r + 0.5) * m)));
      out.push(row);
    }
    return out;
  }

  function create(canvas) {
    const ctx = canvas.getContext("2d");
    let M = null, N = 0, Q = 4;               // matrix, size, quiet-zone width in modules
    let t = 0, target = 0, from = 0, animStart = 0, grow = 0, raf = 0, start = performance.now();
    let tufts = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setMatrix(m) {
      const first = !M;
      M = m; N = m.length;
      if (first) {
        tufts = [];
        const S = N + 2 * Q;
        for (let i = 0; i < S * 6; i++) {        // tufts only on the quiet-zone ring, never on the code
          const x = Math.random() * S, y = Math.random() * S;
          if (x > Q - 0.6 && x < Q + N + 0.6 && y > Q - 0.6 && y < Q + N + 0.6) continue;
          tufts.push({ x: x - S / 2, y: y - S / 2, h: 0.5 + Math.random() * 0.9, c: C.grass[i % 3], ph: Math.random() * 6.28, n: 3 + (i % 3) });
        }
        grow = 0;
      }
      loop();
    }

    function toggle() {
      from = t; target = target ? 0 : 1; animStart = performance.now(); loop();
      return target === 1;
    }

    function size() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      }
      return { W: r.width, H: r.height, dpr };
    }

    function loop() { if (!raf) raf = requestAnimationFrame(frame); }

    function frame(now) {
      raf = 0;
      if (!M) return;
      const { W, H, dpr } = size();
      if (animStart) {
        const p = Math.min(1, (now - animStart) / 1300);
        t = lerp(from, target, ease(p));
        if (p >= 1) { animStart = 0; t = target; }
      }
      grow = Math.min(1, grow + (reduce ? 1 : 0.025));
      const time = (now - start) / 1000;
      draw(W, H, dpr, time);
      if (animStart || grow < 1 || t < 1) loop();      // keep swaying while the garden is showing
    }

    const PALM_H = 21;                          // trunk height in modules
    function draw(W, H, dpr, time) {
      const S = N + 2 * Q, half = S / 2;
      const th = lerp(Math.PI / 4, 0, ease(t));            // ground rotation: 45° isometric → 0° flat
      const squash = lerp(0.52, 1, ease(t));              // camera tilt: steep → straight down
      const zf = lerp(1, 0, ease(t));                      // block height shown
      const garden = Math.max(0, 1 - t * 1.6);             // palm + grass fade out early
      const fit = t > 0.98 ? 1 : 0;
      // scale so the whole plot fits, in either view
      // iso view: the plot's lower half plus the palm's full reach above its centre, centred in the canvas (no dead sky)
      const isoW = S * Math.SQRT2, hh = S * Math.SQRT2 * 0.52 / 2 + 0.6, reach = PALM_H + 4.5;
      const kIso = Math.min(W / (isoW * 1.06), H / (hh + reach + 1.5)), kTop = Math.min(W, H) / (S * 1.04);
      const k = lerp(kIso, kTop, ease(t));
      const cx = W / 2, cy = lerp(H / 2 + (reach - hh) / 2 * kIso, H / 2, ease(t));
      const cos = Math.cos(th), sin = Math.sin(th);
      const P = (x, y, z) => { const rx = x * cos - y * sin, ry = x * sin + y * cos; return [cx + rx * k, cy + ry * k * squash - z * k * zf * 0.9]; };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const poly = (pts, fill, stroke) => {
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
      };

      // the slab the plot sits on
      const slab = 0.9;
      const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
      if (zf > 0.01) {
        for (let i = 0; i < 4; i++) {
          const a = corners[i], b = corners[(i + 1) % 4];
          const nx = (b[1] - a[1]), ny = -(b[0] - a[0]);       // outward normal of this edge
          const nyScreen = nx * sin + ny * cos;
          if (nyScreen <= 0) continue;
          poly([P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], -slab), P(a[0], a[1], -slab)], i % 2 ? C.slabR : C.slabL);
        }
      }
      // ground: light tiles (in the flat view: pure paper, so the code scans)
      poly(corners.map(([x, y]) => P(x, y, 0)), fit ? C.paper : C.tile);
      if (!fit && t < 0.9) {
        ctx.globalAlpha = 1 - t;
        for (let i = 0; i <= S; i += 1) {
          ctx.strokeStyle = C.tileLine; ctx.lineWidth = 1;
          let a = P(-half + i, -half, 0), b = P(-half + i, half, 0); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
          a = P(-half, -half + i, 0); b = P(half, -half + i, 0); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // dark modules as raised sand blocks, painted back to front
      const blocks = [];
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) if (M[r][q]) {
        const x = q - N / 2, y = r - N / 2;
        blocks.push({ x, y, d: (x + 0.5) * sin + (y + 0.5) * cos, wave: Math.min(1, Math.max(0, grow * 2.2 - (Math.hypot(x, y) / N))) });
      }
      blocks.sort((a, b) => a.d - b.d);
      const faces = [[[0, 0], [1, 0], 0, -1], [[1, 0], [1, 1], 1, 0], [[1, 1], [0, 1], 0, 1], [[0, 1], [0, 0], -1, 0]];
      for (const bl of blocks) {
        const hgt = 0.42 * bl.wave;
        const top = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => P(bl.x + u, bl.y + v, hgt));
        if (zf > 0.01 && hgt > 0.01) {
          for (const [a, b, nx, ny] of faces) {
            if (nx * sin + ny * cos <= 0) continue;
            poly([P(bl.x + a[0], bl.y + a[1], hgt), P(bl.x + b[0], bl.y + b[1], hgt), P(bl.x + b[0], bl.y + b[1], 0), P(bl.x + a[0], bl.y + a[1], 0)],
                 nx + ny > 0 && nx >= 0 ? C.sandR : C.sandL);
          }
        }
        // the top face fades from sand to ink as we flatten, so the final code is high contrast
        ctx.globalAlpha = 1;
        poly(top, t > 0.5 ? C.ink : C.sandTop);
        if (t > 0 && t <= 0.5) { ctx.globalAlpha = t * 2; poly(top, C.ink); ctx.globalAlpha = 1; }
        if (fit) { ctx.strokeStyle = C.ink; ctx.lineWidth = 0.6; ctx.stroke(); }   // close hairline seams between modules
      }

      if (garden <= 0) return;
      ctx.globalAlpha = garden;
      // grass tufts around the edge
      for (const tf of tufts) {
        const [gx, gy] = P(tf.x, tf.y, 0), len = tf.h * k * 0.9 * grow;
        ctx.strokeStyle = tf.c; ctx.lineWidth = Math.max(1, k * 0.09); ctx.lineCap = "round";
        for (let j = 0; j < tf.n; j++) {
          const lean = (j - (tf.n - 1) / 2) * 0.35 + Math.sin(time * 1.6 + tf.ph) * 0.12;
          ctx.beginPath(); ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + lean * len * 0.4, gy - len * 0.6, gx + lean * len * 0.8, gy - len);
          ctx.stroke();
        }
      }
      palm(P(0, 0, 0), k, time);
      ctx.globalAlpha = 1;
    }

    // A Liwa date palm: a ringed, slightly curved trunk, arching fronds that sway, and hanging date clusters.
    function palm([bx, by], k, time) {
      const g = grow, hgt = k * PALM_H * g, sway = Math.sin(time * 0.9) * k * 0.4;
      const topX = bx + sway + k * 0.6, topY = by - hgt;
      // trunk rings
      const rings = 16;
      for (let i = 0; i < rings; i++) {
        const u = i / rings, v = (i + 1) / rings;
        const x1 = bx + (topX - bx) * u * u, y1 = by + (topY - by) * u, x2 = bx + (topX - bx) * v * v, y2 = by + (topY - by) * v;
        const w1 = k * lerp(1.1, 0.6, u), w2 = k * lerp(1.1, 0.6, v);
        ctx.beginPath(); ctx.moveTo(x1 - w1, y1); ctx.lineTo(x2 - w2, y2); ctx.lineTo(x2 + w2, y2); ctx.lineTo(x1 + w1, y1); ctx.closePath();
        ctx.fillStyle = i % 2 ? C.trunk : C.trunkDark; ctx.fill();
      }
      if (g < 0.35) return;
      const fg = Math.min(1, (g - 0.35) / 0.65);
      // fronds: a fan of arching leaves, back ones darker
      const fronds = 13;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < fronds; i++) {
        const back = i % 2 === 0;
        if ((pass === 0) !== back) continue;
        const a = -Math.PI / 2 + ((i / (fronds - 1)) - 0.5) * Math.PI * 1.9 + Math.sin(time * 1.1 + i) * 0.05;
        const len = k * (back ? 8.6 : 10) * fg;
        const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.75 + len * 0.45;
        const mx = topX + Math.cos(a) * len * 0.55, my = topY + Math.sin(a) * len * 0.55 - len * 0.18;
        ctx.strokeStyle = back ? C.frondDark : C.frond; ctx.lineWidth = Math.max(1, k * 0.24); ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(topX, topY); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
        // leaflets along the rib
        ctx.lineWidth = Math.max(1, k * 0.16);
        for (let s = 0.15; s < 1; s += 0.07) {
          const px = (1 - s) * (1 - s) * topX + 2 * (1 - s) * s * mx + s * s * ex, py = (1 - s) * (1 - s) * topY + 2 * (1 - s) * s * my + s * s * ey;
          const tx = 2 * (1 - s) * (mx - topX) + 2 * s * (ex - mx), ty = 2 * (1 - s) * (my - topY) + 2 * s * (ey - my), tl = Math.hypot(tx, ty) || 1;
          const nx = -ty / tl, ny = tx / tl, l = k * 1.5 * (1 - s * 0.6) * fg;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + nx * l + tx / tl * l * 0.5, py + ny * l + ty / tl * l * 0.5 + l * 0.35); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - nx * l + tx / tl * l * 0.5, py - ny * l + ty / tl * l * 0.5 + l * 0.35); ctx.stroke();
        }
      }
      // date clusters hanging under the crown
      for (const [dx, n] of [[-1.6, 12], [1.4, 12], [0.1, 9]]) {
        for (let j = 0; j < n; j++) {
          const ox = topX + k * dx + (j % 3 - 1) * k * 0.4, oy = topY + k * (0.9 + Math.floor(j / 3) * 0.42) + Math.sin(time * 1.2 + j) * k * 0.03;
          ctx.beginPath(); ctx.ellipse(ox, oy, k * 0.24 * fg, k * 0.31 * fg, 0, 0, 6.283);
          ctx.fillStyle = j % 2 ? C.date : C.dateDark; ctx.fill();
        }
      }
    }

    return { setMatrix, toggle, isFlat: () => target === 1, redraw: loop };
  }

  return { create, readMatrix };
})();
