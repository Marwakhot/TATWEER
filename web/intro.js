"use strict";
// The LIWA logo writes itself (CSS animation in style.css). As the page scrolls down, the logo shrinks and
// glides to the top-left corner, where it stays as the site logo. It turns white while it sits over the red hero.
(() => {
  const logo = document.querySelector(".liwa");
  const hero = document.querySelector(".auth-hero");
  const hint = document.querySelector(".intro-hint");
  const RATIO = 440 / 1120;  // the SVG's viewBox height / width
  let start, end;

  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  function measure() {
    const vw = innerWidth, vh = innerHeight;
    const w = Math.min(vw * 0.78, 1000, vh * 1.5);
    start = { x: (vw - w) / 2, y: (vh - w * RATIO) / 2, w };
    const small = vw <= 800;
    end = { x: small ? 24 : 48, y: small ? 16 : 28, w: small ? 120 : 170 };
    logo.style.width = w + "px";
    update();
  }

  function update() {
    const p = Math.min(Math.max(scrollY / innerHeight, 0), 1);
    const t = ease(p);
    const x = lerp(start.x, end.x, t), y = lerp(start.y, end.y, t), w = lerp(start.w, end.w, t);
    logo.style.transform = `translate(${x}px, ${y}px) scale(${w / start.w})`;
    hint.style.opacity = String(Math.max(0, 1 - p * 3));
    const mid = y + (w * RATIO) / 2, r = hero.getBoundingClientRect();
    logo.classList.toggle("on-red", r.top <= mid && r.bottom >= mid);
  }

  let queued = false;
  addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  addEventListener("resize", measure);

  // Coming back after logging out skips straight to the login (the logo is already docked).
  if (location.hash === "#login") document.getElementById("login").scrollIntoView();
  measure();
})();
