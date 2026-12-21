// frame_stall / frame_resume (D348): the page is not hidden and no frame was drawn for over a
// second. A timer finds it, since the frames that would are the ones missing: a frame out of the
// window or kept out of sight by its host is not drawn while document.hidden stays false, and a
// player there sees nothing of the game. frame_stall goes out as the gap is found (the player may
// never be back), frame_resume with the gap's length when a frame comes again. long_frame
// (stallWatch.ts) is the other thing: one slow frame inside a played match.

import type { TrackData } from '../platform/types';

/** No frame for this long (ms) on a page not hidden is a stall. */
export const GAP_MS = 1000;
/** Stalls reported per page at most. */
export const MAX_GAPS = 3;
const CHECK_MS = 500;

export class FrameGap {
  private last: number;
  private frames = 0;
  private stalled = false;
  private sent = 0;

  constructor(
    private readonly emit: (name: string, data: TrackData) => void,
    private readonly context: () => TrackData,
    private readonly doc: Pick<Document, 'hidden'> = document,
    private readonly now: () => number = () => performance.now(),
    every: (fn: () => void, ms: number) => unknown = (fn, ms) => setInterval(fn, ms),
  ) {
    this.last = this.now();
    every(() => this.check(), CHECK_MS);
  }

  /** A frame was drawn. */
  frame(): void {
    const now = this.now();
    if (this.stalled) {
      this.stalled = false;
      this.emit('frame_resume', { gap_ms: Math.round(now - this.last), ms: Math.round(now), ...this.context() });
    }
    this.last = now;
    this.frames++;
  }

  /** The timer's look. */
  check(): void {
    const now = this.now();
    // a hidden page draws nothing by right: its gap is not one, and the count starts over as it shows
    if (this.doc.hidden) {
      this.last = now;
      this.stalled = false;
      return;
    }
    if (this.stalled || this.sent >= MAX_GAPS || now - this.last < GAP_MS) return;
    this.stalled = true;
    this.sent++;
    this.emit('frame_stall', { ms: Math.round(now), frames: this.frames, ...this.context() });
  }
}
