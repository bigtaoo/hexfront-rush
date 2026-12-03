// The round DOM buttons at the bottom bar's right end (index.html: #muteBtn, #pauseBtn or
// #leaveBtn, and #speedBtn in a replay), measured so the gold pill (hud.ts goldSlotX) stays left of
// them. A fixed width missed the replay's speed button and a notched phone's safe-area inset; this
// reads where they really are, a few times a second and on a resize, not every frame.

/** What the round buttons take of the bar's right end in a match (index.html: pause 68 px and mute
 *  10 px in, each 50 px across), px. Used where there is no page to measure (the tests). */
export const BOTTOM_BTNS_W = 118;
const IDS = ['muteBtn', 'pauseBtn', 'leaveBtn', 'speedBtn'];
/** How often the row is measured again, seconds of drawn time. */
const EVERY_S = 0.25;
/** A button whose box ends this far above the screen's bottom is not in the bottom bar (px). */
const BAR_REACH = 90;

export class BtnRow {
  private w = BOTTOM_BTNS_W;
  private age = Infinity;
  private lastW = -1;

  /** How far in from the right-hand edge the bottom bar's buttons reach now, px. */
  reserve(dt: number, W: number, H: number): number {
    this.age += Math.max(0, dt);
    if (this.age >= EVERY_S || W !== this.lastW) {
      this.age = 0;
      this.lastW = W;
      this.w = this.measure(W, H);
    }
    return this.w;
  }

  private measure(W: number, H: number): number {
    // no page to measure (the tests, whose stand-in document only makes canvases)
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return BOTTOM_BTNS_W;
    let left = Infinity;
    for (const id of IDS) {
      const r = document.getElementById(id)?.getBoundingClientRect();
      // a hidden button measures 0 x 0
      if (!r || r.width <= 0 || r.height <= 0 || r.bottom < H - BAR_REACH) continue;
      left = Math.min(left, r.left);
    }
    return left === Infinity ? 0 : Math.max(0, W - left);
  }
}
