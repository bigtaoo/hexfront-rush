// The frame limiter the client's requestAnimationFrame loop runs behind (qualityRuntime.ts), at
// the frame rate cap of the quality level (quality.ts). Ported from standing's quality.ts.

// The gate as standing has it (its 5d8db2f): locked to the display, read through iOS callback jitter.
/** A frame passes the gate once this many refreshes short of the cap's interval have gone by. */
const GATE_SLACK = 0.6;
/** Animation-frame gaps the refresh estimate is the median of (odd, so the median is one of them). */
const VSYNC_WINDOW = 31;
/** The estimate is worked out again every this many gaps. */
const VSYNC_EVERY = 4;

/**
 * Frame limiter for a requestAnimationFrame loop, locked to the display: it runs every n-th
 * refresh, n the most whole refreshes that fit in the cap's interval (one on a 60 or 90 Hz
 * screen at 60 fps, two on 120 or 144 Hz), so every frame lasts the same. A fixed schedule
 * would alternate one and two refreshes on 90 or 144 Hz, drift off a 60.1 Hz screen into a
 * skipped refresh every few seconds, and squeeze a short frame in after a late one.
 *
 * The refresh is read from the animation frames themselves: the last VSYNC_WINDOW gaps' time
 * over the refreshes they span, each gap a whole number of their median. iOS stamps a frame
 * when its callback runs, so a late callback is followed by an early one (24 ms then 9 on a
 * 60 Hz screen); the shortest gap would read that as a 110 Hz screen, call every ordinary frame
 * a missed refresh and tighten the gate. This estimate stays on the refresh through that
 * jitter and the odd missed refresh, and follows a screen that really slows down (a phone's
 * battery saver) within about a second. A frame passes
 * once the time since the last one passed is within GATE_SLACK refreshes of the cap's
 * interval, which leaves over half a refresh of room for timestamp jitter either way; after a
 * late frame the count starts again from it.
 */
export class FrameGate {
  /** The display's refresh interval estimate, ms. */
  vsync = 1000 / 60;
  private lastCall = -Infinity;
  private lastPass = -Infinity;
  private readonly recent = new Float64Array(VSYNC_WINDOW);
  private readonly sorted = new Float64Array(VSYNC_WINDOW);
  private seen = 0;

  constructor(public fps: number) {}

  pass(nowMs: number): boolean {
    const gap = nowMs - this.lastCall;
    this.lastCall = nowMs;
    // a gap over 100 ms is a pause or a stall, not a refresh rate
    if (gap > 1 && gap < 100) this.note(gap);
    if (nowMs - this.lastPass < 1000 / this.fps - this.vsync * GATE_SLACK) return false;
    this.lastPass = nowMs;
    return true;
  }

  /** What one frame should last at this cap and refresh: a whole number of refreshes. */
  get frameMs(): number {
    return Math.max(1, Math.ceil(1000 / this.fps / this.vsync - GATE_SLACK)) * this.vsync;
  }

  private note(gap: number): void {
    this.recent[this.seen % VSYNC_WINDOW] = gap;
    this.seen++;
    if (this.seen >= VSYNC_WINDOW && this.seen % VSYNC_EVERY) return;
    // filling up, the gaps so far, so a 120 Hz screen is locked to from its first frames
    const n = Math.min(this.seen, VSYNC_WINDOW);
    const sorted = n === VSYNC_WINDOW ? this.sorted : this.sorted.subarray(0, n);
    sorted.set(n === VSYNC_WINDOW ? this.recent : this.recent.subarray(0, n));
    const median = sorted.sort()[n >> 1];
    // the window's time over the refreshes it spans: a late and an early gap make two
    let ms = 0, refreshes = 0;
    for (let i = 0; i < n; i++) {
      ms += sorted[i];
      refreshes += Math.max(1, Math.round(sorted[i] / median));
    }
    this.vsync = ms / refreshes;
  }
}
