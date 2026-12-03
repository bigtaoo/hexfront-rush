// The quality governor (quality.ts says what the levels are and where a device starts): it moves
// the level with the measured frame rate, down quickly when frames run slow for a few seconds, up
// slowly after a long stable stretch, never past the device's range. A display that can only show
// 30 frames a second is held on its level (refreshCap). Ported from standing's quality.ts;
// qualityRuntime.ts feeds it every frame.

import { LEVELS, type LevelRange } from './quality';

export interface GovernorOptions {
  /** Seconds per measuring window. */
  window: number;
  /** Slow windows in a row before stepping down. */
  slowWindows: number;
  /** Stable seconds before trying a level up; doubles when a try fails, up to maxUpAfter. */
  upAfter: number;
  maxUpAfter: number;
  /** A drop this soon (s) after stepping up counts as a failed try. */
  probe: number;
}

/** A display refreshing at about this rate (an iPhone in Low Power Mode, which caps animation
 *  frames at 30) cannot show more frames, whatever the level: the governor holds such a
 *  display to it rather than stepping down for frames it could never have had. */
const LOW_REFRESH = 30;

/** The most frames a second the display can show, for the governor; Infinity unless the refresh
 *  reads as LOW_REFRESH. A device too slow for its level reads as a refresh between rates
 *  (frames of one and two refreshes) and is not held; one that ran every other refresh
 *  throughout already draws the even 30 that stepping down would get it. */
export function refreshCap(vsync: number): number {
  return Math.abs(1000 / vsync - LOW_REFRESH) <= 3 ? LOW_REFRESH : Infinity;
}

export const GOVERNOR: GovernorOptions = { window: 2, slowWindows: 2, upAfter: 30, maxUpAfter: 240, probe: 10 };
/** Under this share of the level's frame rate a window is slow; over the second, stable. */
const SLOW = 0.8;
const STABLE = 0.9;

export class FrameGovernor {
  level: number;
  private frames = 0;
  private time = 0;
  private slow = 0;
  private stable = 0;
  private upAfter: number;
  private sinceUp = Infinity;

  constructor(
    private readonly range: LevelRange,
    private readonly opts: GovernorOptions = GOVERNOR,
  ) {
    this.level = range.start;
    this.upAfter = opts.upAfter;
  }

  /** Feeds one frame's length in seconds and the display's frame cap (refreshCap); true when the level changed. */
  sample(dt: number, cap = Infinity): boolean {
    // pauses (hidden tab, app in background) and single hitches say nothing about load
    if (!(dt > 0 && dt < 0.25)) return false;
    this.frames++;
    this.time += dt;
    this.sinceUp += dt;
    if (this.time < this.opts.window) return false;
    const fps = this.frames / this.time;
    const span = this.time;
    this.frames = this.time = 0;
    const target = Math.min(LEVELS[this.level].fps, cap);
    if (fps < target * SLOW) {
      this.stable = 0;
      if (++this.slow < this.opts.slowWindows || this.level <= this.range.min) return false;
      if (this.sinceUp < this.opts.probe) this.upAfter = Math.min(this.upAfter * 2, this.opts.maxUpAfter);
      this.slow = 0;
      this.level--;
      return true;
    }
    this.slow = 0;
    this.stable = fps >= target * STABLE ? this.stable + span : 0;
    if (this.stable < this.upAfter || this.level >= this.range.max) return false;
    this.stable = 0;
    this.sinceUp = 0;
    this.level++;
    return true;
  }
}
