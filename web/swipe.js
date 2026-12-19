"use strict";
// A swipeable deck of cards: right to approve, left to reject, up for later; click a card to flip it.
// Shared by the organiser's approval decks and the business's applicant decks. Options:
//   kind (css class), rows, face(r) -> {front, back}, title(r), send(r, "approve"|"reject", note) -> Promise,
//   onDecided(r), and optionally blocked(r, what) -> reason, onRefuse(card, r), askReason + reasons,
//   yes/no words for the buttons, label (for screen readers), empty (text when done), left(n) (the count line).
function swipeDeck(o) {
  const type = o.kind, rows = o.rows;
  const YES = o.yes || "Approve", NO = o.no || "Reject";
  const blocked = (r, what) => (o.blocked ? o.blocked(r, what) : "");
  const queue = rows.slice();
  const cards = new Map();
  const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, quiet ? 0 : ms));
  let busy = false;

  const stack = el("div", { class: "sw-stack" });
  const hint = el("p", { class: "sw-hint", role: "status" });
  const count = el("p", { class: "sw-count", "aria-live": "polite" });
  const act = (cls, icon, label, fn) => el("button", { type: "button", class: `ghost sw-act ${cls}`, onclick: () => fn() }, el("i", { "aria-hidden": "true" }, icon), label);
  const noBtn = act("no", "✕", NO, () => reject()), laterBtn = act("later", "↑", "Later", () => later()), yesBtn = act("yes", "✓", YES, () => approve());
  const controls = el("div", { class: "sw-controls" }, noBtn, laterBtn, yesBtn);
  const stage = el("div", { class: `sw-stage sw-${type}`, tabindex: "0", role: "group",
    "aria-label": `${o.label || type} cards. Left arrow: ${NO.toLowerCase()}, right arrow: ${YES.toLowerCase()}, up arrow leaves for later, Enter flips the card.` }, stack, count, controls, hint);

  const say = (msg) => { hint.textContent = msg || `Drag the card: right to ${YES.toLowerCase()}, left to ${NO.toLowerCase()}, up for later. Click it to flip.`; hint.classList.toggle("warn", Boolean(msg)); };

  function build(r) {
    const { front, back } = o.face(r);
    const backFace = el("div", { class: "sw-face sw-back" }, el("p", { class: "sw-back-title" }, (o.title && o.title(r)) || "Details"), ...back,
      el("span", { class: "sw-flip", "aria-hidden": "true" }, "↺ Flip back"));
    const frontFace = el("div", { class: "sw-face sw-front" }, ...front, el("span", { class: "sw-flip", "aria-hidden": "true" }, "↻ Click for more"));
    backFace.inert = true;
    const card = el("article", { class: "sw-card" }, el("div", { class: "sw-inner" }, frontFace, backFace),
      el("b", { class: "sw-mark yes", "aria-hidden": "true" }, YES), el("b", { class: "sw-mark no", "aria-hidden": "true" }, NO), el("b", { class: "sw-mark later", "aria-hidden": "true" }, "Later"));
    card.addEventListener("sw-change", sync);
    card.flip = (on = !card.classList.contains("flipped")) => {
      card.classList.toggle("flipped", on); frontFace.inert = on; backFace.inert = !on;
    };
    drag(card);
    return card;
  }

  // Put every card in its place: the first one in front, the next three fanned out behind it.
  function lay() {
    const shown = queue.slice(0, 4);
    for (const [r, card] of cards) if (!shown.includes(r)) { card.remove(); cards.delete(r); }
    shown.forEach((r, i) => {
      if (!cards.has(r)) { const card = build(r); cards.set(r, card); stack.append(card); }
      const card = cards.get(r);
      card.dataset.depth = i; card.inert = i > 0;
      card.style.transform = ""; card.style.opacity = "";
    });
    if (!queue.length) stack.replaceChildren(el("div", { class: "sw-done" }, el("b", {}, "All done!"), el("p", {}, o.empty || "Nothing is waiting for you.")));
    stack.classList.toggle("empty", !queue.length);
    count.replaceChildren(el("b", {}, String(queue.length)), o.left ? o.left(queue.length) : queue.length === 1 ? " approval left in this deck" : " approvals left in this deck");
    count.hidden = controls.hidden = hint.hidden = !queue.length;
    sync();
  }
  function sync() {
    if (!queue.length) return;
    for (const [btn, what] of [[yesBtn, "approve"], [noBtn, "reject"]]) {
      const why = blocked(queue[0], what);
      btn.setAttribute("aria-disabled", String(Boolean(why))); btn.title = why;
    }
    say();
  }
  const top = () => cards.get(queue[0]);
  const marks = (card, dx, dy) => {
    const up = -dy > Math.abs(dx);
    card.style.setProperty("--yes", up ? 0 : Math.min(1, Math.max(0, dx / 110)));
    card.style.setProperty("--no", up ? 0 : Math.min(1, Math.max(0, -dx / 110)));
    card.style.setProperty("--later", up ? Math.min(1, -dy / 100) : 0);
  };
  const settle = (card) => { card.style.transform = ""; marks(card, 0, 0); };
  function refuse(card, why) {
    settle(card); say(why);
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
    if (o.onRefuse) o.onRefuse(card, queue[0]);
  }
  const away = (card, x, y, turn) => {
    card.classList.remove("shake"); card.classList.add("leaving");
    card.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg)`; card.style.opacity = "0";
    return wait(340);
  };

  async function decide(decision, note) {
    const r = queue[0], card = top(), dir = decision === "approve" ? 1 : -1;
    busy = true;
    marks(card, dir * 200, 0);
    try {
      await Promise.all([o.send(r, decision, note), away(card, dir * innerWidth * .7, 40, dir * 22)]);
      queue.shift(); lay();
      o.onDecided(r);
    } catch (e) { // the server said no: the card comes back
      card.classList.remove("leaving"); card.style.opacity = ""; settle(card); say(e.message);
    } finally { busy = false; stage.focus({ preventScroll: true }); }
  }
  function approve() {
    if (busy || !queue.length) return;
    const why = blocked(queue[0], "approve");
    if (why) refuse(top(), why); else decide("approve");
  }
  // Rejecting always needs a reason, because the applicant is told why. It is written on the card.
  function reject() {
    if (busy || !queue.length) return;
    const card = top(), why = blocked(queue[0], "reject");
    if (why) { refuse(card, why); return; }
    settle(card);
    if (!o.askReason) { decide("reject"); return; }
    if (card.querySelector(".sw-why")) return;
    const note = el("textarea", { rows: "3", maxlength: "1000", placeholder: "They will see this, so tell them what to fix", "aria-label": "Reason" });
    const send = el("button", { type: "submit", class: "ghost sw-go" }, "Reject");
    const ready = () => { send.disabled = !note.value.trim(); };
    const inner = card.querySelector(".sw-inner");
    const close = () => { sheet.remove(); inner.inert = false; stage.focus({ preventScroll: true }); };
    const sheet = el("form", { class: "sw-why", onsubmit: (e) => { e.preventDefault(); const v = note.value.trim(); if (v && !busy) { close(); decide("reject", v); } } },
      el("h4", {}, "Why are you rejecting it?"),
      el("div", { class: "sw-reasons" }, (o.reasons || []).map((t) => el("button", { type: "button", class: "ghost", onclick: () => { note.value = t; ready(); note.focus(); } }, t))),
      note, el("div", { class: "sw-why-end" }, el("button", { type: "button", class: "ghost", onclick: close }, "Keep it"), send));
    note.addEventListener("input", ready); ready();
    sheet.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });
    inner.inert = true; card.append(sheet); note.focus({ preventScroll: true });
  }
  async function later() {
    if (busy || !queue.length) return;
    const card = top();
    if (card.querySelector(".sw-why")) return;
    if (queue.length === 1) { settle(card); say("This is the only card left in the deck."); return; }
    busy = true;
    marks(card, 0, -200);
    await away(card, 0, -innerHeight * .7, 0);
    const r = queue.shift(); queue.push(r);
    card.remove(); cards.delete(r); // it is dealt again, face up, at the back
    lay(); busy = false; stage.focus({ preventScroll: true });
  }

  function drag(card) {
    let start = null;
    card.addEventListener("pointerdown", (e) => {
      if (busy || card !== top() || e.button || e.target.closest("a, button, select, input, textarea, label, .sw-why") || card.querySelector(".sw-why")) return;
      start = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, id: e.pointerId };
    });
    card.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.moved) {
        if (Math.hypot(dx, dy) < 7) return;
        start.moved = true; card.setPointerCapture(e.pointerId); card.classList.add("dragging");
      }
      const y = dy > 0 ? dy * .25 : dy; // there is nothing below, so pulling down resists
      card.style.transform = `translate(${dx}px, ${y}px) rotate(${dx / 28}deg)`;
      marks(card, dx, dy);
    });
    card.addEventListener("pointerup", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y, speed = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - start.t), { moved } = start;
      start = null; card.classList.remove("dragging");
      if (!moved) { card.flip(); return; }
      const far = (v, limit) => v > limit || (v > 60 && speed > .9); // a long drag, or a quick flick
      if (-dy > Math.abs(dx) && far(-dy, 120)) later();
      else if (Math.abs(dx) > Math.abs(dy) && far(dx, 130)) approve();
      else if (Math.abs(dx) > Math.abs(dy) && far(-dx, 130)) reject();
      else settle(card);
    });
    card.addEventListener("pointercancel", () => { start = null; card.classList.remove("dragging"); settle(card); });
    card.addEventListener("dragstart", (e) => e.preventDefault());
  }

  stage.addEventListener("keydown", (e) => {
    if (e.target.closest("select, input, textarea, a")) return;
    const run = { ArrowRight: approve, ArrowLeft: reject, ArrowUp: later,
                  Enter: e.target.closest("button") ? null : () => { if (queue.length) top().flip(); } }[e.key];
    if (run) { e.preventDefault(); run(); }
  });
  lay();
  return stage;
}
