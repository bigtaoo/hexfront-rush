// The quick match's difficulty tray (index.html #quickPop) opens on the button it belongs to: a
// tray with a notch pointing at the quick button, under it where the screen has the room and over
// it where it does not. It used to open as a row at the foot of the lobby's column, a long way
// from the finger that asked for it, and on a short landscape phone below the fold.

import type { Box } from './dom';

/** The gap between the button and the tray (the notch sits in it), and the margin kept to the
 *  screen's edges. */
const GAP = 12, EDGE = 8;
/** How near the tray's own rounded ends the notch may go. */
const CARET_END = 20;

export type TrayPlace = { x: number; y: number; caret: number; side: 'below' | 'above' };

/** Where the tray goes, in screen pixels: centred on the button and held on the screen, below it
 *  if it fits there, else above, else below anyway (the menu scrolls). caret: the notch's x inside
 *  the tray, kept on the button while the tray itself was pushed back from an edge. */
export function trayPlace(btn: Box, w: number, h: number, viewW: number, viewH: number): TrayPlace {
  const mid = (btn.left + btn.right) / 2;
  const x = Math.max(EDGE, Math.min(viewW - EDGE - w, mid - w / 2));
  const fitsBelow = btn.bottom + GAP + h <= viewH - EDGE;
  const fitsAbove = btn.top - GAP - h >= EDGE;
  const side = fitsBelow || !fitsAbove ? 'below' : 'above';
  const y = side === 'below' ? btn.bottom + GAP : btn.top - GAP - h;
  const caret = Math.max(CARET_END, Math.min(w - CARET_END, mid - x));
  return { x, y, caret, side };
}

/** Puts the open tray in its place (boot.ts opens it; dom.ts fitTools runs this after a fit, so a
 *  turned phone moves it too). The tray is placed inside the lobby's column (index.html:
 *  .menuMain is its positioned box), so it scrolls with the buttons it belongs to. */
export function placeTray(): void {
  const tray = document.getElementById('quickPop'), btn = document.getElementById('quickBtn');
  const box = tray?.offsetParent;
  if (!tray || !btn || !box || tray.classList.contains('hidden')) return;
  const o = box.getBoundingClientRect();
  const p = trayPlace(btn.getBoundingClientRect(), tray.offsetWidth, tray.offsetHeight, document.documentElement.clientWidth, window.innerHeight);
  tray.style.setProperty('--trayX', `${Math.round(p.x - o.left)}px`);
  tray.style.setProperty('--trayY', `${Math.round(p.y - o.top)}px`);
  tray.style.setProperty('--caret', `${Math.round(p.caret)}px`);
  tray.dataset.side = p.side;
}
