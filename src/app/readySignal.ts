// game_ready, once a page (D347). The platform takes its own loading screen away and starts
// counting play on it (Bridge's gameplay_30s / gameplay_60s run from it), so it goes out with the
// first frame drawn without the loading screen over it: the menu, or the board of a match the page
// went straight into. Until 0.7.3 it waited for a frame of the menu: a page that began a match
// before its first frame (the first run's tutorial with its art already in) never sent it until
// the player was back on the menu.
//
// A page can also be up with no frame at all: a frame the host keeps out of sight until it hears
// game_ready is not drawn by the browser, and a game that waits for a frame to say it is ready
// then waits for good. So when the start is over, the page is visible and no frame came for
// READY_WAIT_MS, it goes out by the clock. ready_sent says which of the two it was.

import type { Platform, TrackData } from '../platform/types';

/** A visible page with no frame for this long after the start sends game_ready by the clock. */
export const READY_WAIT_MS = 1500;
const CHECK_MS = 250;

export interface ReadyTimers {
  every: (fn: () => void, ms: number) => unknown;
  clear: (t: unknown) => void;
  now: () => number;
}

export class ReadySignal {
  private sent = false;
  /** When the wait for a frame began (the start over, or the page shown again); -1: not armed. */
  private since = -1;
  private frames = 0;
  private timer: unknown = null;

  constructor(
    private readonly platform: Pick<Platform, 'loaded' | 'track'>,
    /** The loading screen is up (loading.ts). */
    private readonly covering: () => boolean,
    /** What ready_sent says besides how it went out. */
    private readonly context: () => TrackData = () => ({}),
    private readonly doc: Pick<Document, 'hidden'> = document,
    private readonly timers: ReadyTimers = {
      every: (fn, ms) => setInterval(fn, ms),
      clear: (t) => clearInterval(t as ReturnType<typeof setInterval>),
      now: () => performance.now(),
    },
  ) {}

  /** game_ready went out. */
  get done(): boolean {
    return this.sent;
  }

  /** The start is over (boot.ts, after the loading screen was told so). */
  arm(): void {
    if (this.sent || this.since >= 0) return;
    this.since = this.timers.now();
    this.timer = this.timers.every(() => this.check(), CHECK_MS);
  }

  /** A frame was drawn. */
  frame(): void {
    if (this.sent || this.since < 0) return;
    this.frames++;
    this.since = this.timers.now();
    if (!this.covering()) this.send('frame');
  }

  private check(): void {
    if (this.sent) return;
    const now = this.timers.now();
    // a hidden page draws nothing by right: the wait starts over when it shows
    if (this.doc.hidden) return void (this.since = now);
    if (now - this.since >= READY_WAIT_MS) this.send('timer');
  }

  private send(by: 'frame' | 'timer'): void {
    this.sent = true;
    if (this.timer !== null) this.timers.clear(this.timer);
    this.timer = null;
    this.platform.loaded();
    this.platform.track('ready_sent', { by, ms: Math.round(this.timers.now()), frames: this.frames, cover: this.covering(), ...this.context() });
  }
}
