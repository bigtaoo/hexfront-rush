// The round DOM buttons at the bottom bar's right end (index.html: #muteBtn, #pauseBtn or
// #leaveBtn, and #speedBtn in a replay), measured so the gold pill (hud.ts goldSlotX) stays left of
// them and the status line (hudStatus.ts) above them. A fixed width missed the replay's speed button
// and a notched phone's safe-area inset; this reads where they really are, a few times a second and
// on a resize, not every frame.
//
// THEY STAND TALLER THAN THE BAR ON A LOW SCREEN: each is 50 px across, 12 px off the bottom, so
// they reach 62 px up, and a 320 or 390 px high landscape phone's bar is 54. Their top edge is
// measured too: the status line sat 2 px into the pause button on a 568 x 320 phone.
//
// IN THE CANVAS'S OWN PX: the buttons' boxes are the page's (viewport) px, the HUD lays out in the
// canvas's (boot.ts sizes it to the window, id "game"), so each box is taken from the canvas's own
// corner: a canvas off the page's top left (a scrolled page, a frame round it) would otherwise lift
// the status line by the offset, into the buttons or far above them.

/** What the round buttons take of the bar's right end in a match (index.html: pause 68 px and mute
 *  10 px in, each 50 px across), px. Used where there is no page to measure (the tests). */
export const BOTTOM_BTNS_W = 118;
/** How far above the screen's bottom the round buttons reach in a match (index.html: 50 px across,
 *  12 px off the bottom), px. Used where there is no page to measure. */
export const BOTTOM_BTNS_RISE = 62;
const IDS = ['muteBtn', 'pauseBtn', 'leaveBtn', 'speedBtn'];
/** How often the row is measured again, seconds of drawn time. */
const EVERY_S = 0.25;
/** A button whose box ends this far above the screen's bottom is not in the bottom bar (px). */
const BAR_REACH = 90;
/** The game's canvas (boot.ts). */
const CANVAS_ID = 'game';

export class BtnRow {
  private w = BOTTOM_BTNS_W;
  private y = Infinity;
  private age = Infinity;
  private lastW = -1;
  private lastH = -1;

  /** How far in from the right-hand edge the bottom bar's buttons reach now, px. */
  reserve(dt: number, W: number, H: number): number {
    this.age += Math.max(0, dt);
    if (this.age >= EVERY_S || W !== this.lastW || H !== this.lastH) {
      this.age = 0;
      this.lastW = W;
      this.lastH = H;
      this.measure(W, H);
    }
    return this.w;
  }
  /** The highest top edge of those buttons as last measured (reserve), screen px; Infinity when
   *  none is showing. */
  get top(): number {
    return this.y;
  }

  private measure(W: number, H: number): void {
    // no page to measure (the tests, whose stand-in document only makes canvases)
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
      this.w = BOTTOM_BTNS_W;
      this.y = H - BOTTOM_BTNS_RISE;
      return;
    }
    const c = document.getElementById(CANVAS_ID)?.getBoundingClientRect();
    const ox = c?.left ?? 0, oy = c?.top ?? 0;
    let left = Infinity, top = Infinity;
    for (const id of IDS) {
      const r = document.getElementById(id)?.getBoundingClientRect();
      // a hidden button measures 0 x 0
      if (!r || r.width <= 0 || r.height <= 0 || r.bottom - oy < H - BAR_REACH) continue;
      left = Math.min(left, r.left - ox);
      top = Math.min(top, r.top - oy);
    }
    this.w = left === Infinity ? 0 : Math.max(0, W - left);
    this.y = top;
  }
}
