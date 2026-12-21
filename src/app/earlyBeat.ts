// early_beat (D348): the page's first minute (from its opening, the clock's zero), a beat every five seconds, by a timer and not by the
// frames, so a page that draws nothing still says it is open. Events reach the platform in batches
// and page_hidden is lost when the player really leaves, so the last beat a session sent is how
// long it stayed; each says how many frames were drawn since the one before, whether the page was
// hidden and what was on it.

import type { TrackData } from '../platform/types';

export const BEAT_MS = 5000;
/** A minute of them. */
export const BEATS = 12;
const CHECK_MS = 1000;

export class EarlyBeat {
  private n = 0;
  private frames = 0;
  private timer: unknown;

  constructor(
    private readonly emit: (name: string, data: TrackData) => void,
    private readonly context: () => TrackData,
    private readonly doc: Pick<Document, 'hidden'> = document,
    private readonly now: () => number = () => performance.now(),
    every: (fn: () => void, ms: number) => unknown = (fn, ms) => setInterval(fn, ms),
    private readonly clear: (t: unknown) => void = (t) => clearInterval(t as ReturnType<typeof setInterval>),
  ) {
    this.timer = every(() => this.check(), CHECK_MS);
  }

  /** A frame was drawn. */
  frame(): void {
    this.frames++;
  }

  /** The timer's look: the beat that is due, if one is (a timer held back sends the latest only). */
  check(): void {
    const due = Math.min(BEATS, Math.floor(this.now() / BEAT_MS));
    if (due > this.n) {
      this.n = due;
      this.emit('early_beat', { n: due, sec: Math.round((due * BEAT_MS) / 1000), ms: Math.round(this.now()), frames: this.frames, hidden: this.doc.hidden, ...this.context() });
      this.frames = 0;
    }
    if (this.n >= BEATS) this.clear(this.timer);
  }
}
