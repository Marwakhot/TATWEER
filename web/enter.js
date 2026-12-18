"use strict";
// Arriving from a card on the demo page: that card's colour covers the screen for a moment and then lifts away
// (themes.css draws it), so the jump from the card to the portal looks like one movement.
// Loaded in <head>, before the page paints.
(() => {
  let colour = null;
  try { colour = sessionStorage.getItem("liwa-enter"); sessionStorage.removeItem("liwa-enter"); } catch (e) { /* storage blocked */ }
  if (!colour || !/^#[0-9a-f]{6}$/i.test(colour)) return;
  const root = document.documentElement;
  // The student card opens into a dark room: the page stays black until the board lights up (board.js).
  if (colour.toLowerCase() === "#060403") { root.classList.add("dark-room"); root.dataset.arrival = "dark"; }
  root.style.setProperty("--enter", colour);
  root.classList.add("entering");
  setTimeout(() => root.classList.remove("entering"), 1300);
})();
