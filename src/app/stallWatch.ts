// long_frame (D188): a frame of a played match that took over a second, sent as an event of its
// own so a freeze a player reports can be traced to what the game was doing. performance_sample
// (perfSample.ts) only says that such a frame happened in a window and how long it was; this says
// when in the match, how soon after a building fell, at what quality level with how many troops on
// the field, and -- where the browser reports long animation frames -- whose script held the main
// thread, and for how much of the frame (the rest is style, layout, painting or the GPU).
//
// The long-animation-frame entry for a frame arrives after the frame, so the stall is held for a
// few frames and sent with the longest entry that overlaps it. A few go out per page at most.

import type { TrackData } from '../platform/types';

/** A frame longer than this (ms) is a stall. */
export const STALL_MS = 1000;
/** Stalls reported per page at most. */
export const MAX_STALLS = 3;
/** Frames a stall waits for its long-animation-frame entry before it goes out without one. */
const SETTLE_FRAMES = 4;
/** Long-animation-frame entries kept to match a stall against. */
const KEEP = 8;

/** What the game was doing, from its owner (pageTelemetry.ts). */
export type StallContext = () => TrackData;

/** The part of a PerformanceLongAnimationFrameTiming this reads (not in every TS lib yet). */
export type LoafEntry = {
  startTime: number;
  duration: number;
  renderStart?: number;
  styleAndLayoutStart?: number;
  scripts?: readonly { duration: number; sourceURL?: string; sourceFunctionName?: string; sourceCharPosition?: number; invoker?: string }[];
};

/** A script's place without its query string or path: `index-abc.js:fn:1234`. */
export function scriptPlace(s: NonNullable<LoafEntry['scripts']>[number]): string {
  const file = (s.sourceURL ?? '').split(/[?#]/)[0]!.split('/').pop() ?? '';
  return `${file}:${s.sourceFunctionName ?? ''}:${s.sourceCharPosition ?? -1}`.slice(0, 120);
}

export class StallWatch {
  private last: number | null = null;
  private sent = 0;
  private pending: { from: number; to: number; data: TrackData; wait: number } | null = null;
  private loafs: LoafEntry[] = [];

  constructor(
    private readonly emit: (data: TrackData) => void,
    private readonly context: StallContext,
    private readonly version: string,
    observe: ((cb: (entries: LoafEntry[]) => void) => void) | null = StallWatch.observer(),
  ) {
    observe?.((entries) => {
      for (const e of entries) this.loafs.push(e);
      if (this.loafs.length > KEEP) this.loafs.splice(0, this.loafs.length - KEEP);
    });
  }

  /** The browser's long-animation-frame feed, or null where there is none. */
  static observer(): ((cb: (entries: LoafEntry[]) => void) => void) | null {
    const PO = globalThis.PerformanceObserver;
    if (!PO || !PO.supportedEntryTypes?.includes('long-animation-frame')) return null;
    return (cb) => {
      try {
        new PO((list) => cb(list.getEntries() as unknown as LoafEntry[])).observe({ type: 'long-animation-frame', buffered: false });
      } catch {
        // a browser that lists the type but will not observe it: no attribution, the stall still goes
      }
    };
  }

  /** A frame drawn at `now` (ms); `active` while a match is being played on a visible page. */
  frame(now: number, active: boolean): void {
    if (this.pending && --this.pending.wait <= 0) this.send();
    // `last` is only ever an active frame's, so this is checked on the first inactive one too: a
    // frame that ends or pauses the match is measured from the played one before it (D190), and
    // a freeze in the frame that took the match away -- a base falling -- is the likeliest one
    if (this.last !== null && now - this.last > STALL_MS && this.sent + (this.pending ? 1 : 0) < MAX_STALLS) {
      if (this.pending) this.send();
      // the context is taken now, on the frame after the stall: the match as the player came back to it
      const data: TrackData = { frame_ms: Math.round(now - this.last), ...this.context(), game_version: this.version };
      this.pending = { from: this.last, to: now, data, wait: SETTLE_FRAMES };
    }
    this.last = active ? now : null;
  }

  /** The frames stopped without a frame saying so (the page hidden): the next one starts afresh. */
  gap(): void {
    this.last = null;
    if (this.pending) this.send();
  }

  private send(): void {
    const p = this.pending!;
    this.pending = null;
    this.sent++;
    let best: LoafEntry | null = null;
    for (const e of this.loafs) {
      if (e.startTime + e.duration < p.from - 50 || e.startTime > p.to) continue;
      if (!best || e.duration > best.duration) best = e;
    }
    const d = p.data;
    d.loaf = !!best;
    if (best) {
      const scripts = best.scripts ?? [];
      d.loaf_ms = Math.round(best.duration);
      d.script_ms = Math.round(scripts.reduce((s, x) => s + x.duration, 0));
      // from when rendering began (rAF callbacks, style, layout, paint) to the frame's end
      d.render_ms = best.renderStart ? Math.round(best.startTime + best.duration - best.renderStart) : -1;
      d.style_ms = best.styleAndLayoutStart ? Math.round(best.startTime + best.duration - best.styleAndLayoutStart) : -1;
      const top = scripts.reduce<(typeof scripts)[number] | null>((a, x) => (!a || x.duration > a.duration ? x : a), null);
      if (top) {
        d.top_script = scriptPlace(top);
        d.top_script_ms = Math.round(top.duration);
        d.top_invoker = (String(top.invoker ?? '').split(/[?#]/)[0]!.split('/').pop() ?? '').slice(0, 80);
      }
    }
    this.emit(d);
  }
}
