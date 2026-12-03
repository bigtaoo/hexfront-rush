// performance_sample (D155, the Playgama telemetry guide's contract): the frame times of active,
// visible battle, summed up about every 30 s of it and sent as one event. Only a match being played
// counts: not the loading, the menus, the results, a pause, an ad or a hidden page. A gap the page
// spent hidden is no frame: the clock starts over on the first frame back (gap()).
//
// The counters (JS errors, unhandled rejections, lost WebGL contexts) are for the window they fall
// in, not the page's life; their messages never go out.

import type { TrackData } from '../platform/types';

/** Active play per sample, ms. */
export const WINDOW_MS = 30_000;
/** A window cut short (the page going to the background) goes out when it holds at least this. */
export const MIN_PARTIAL_MS = 10_000;
/** The frame-time marks the stutter counts are taken at, ms. */
const OVER = [50, 100, 250, 500, 1000] as const;

export type PerfFault = 'js_error' | 'unhandled_rejection' | 'webgl_context_loss';

const r1 = (x: number): number => Math.round(x * 10) / 10;
/** Nearest-rank percentile of an ascending list. */
const pct = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]!;

export class PerfSampler {
  private times: number[] = [];
  private last: number | null = null;
  private start: number | null = null;
  /** When a window too short to send went to the background (flush): the page's time away is
   *  taken out of its window_ms on the first frame back, as it is out of active_ms. */
  private hiddenAt: number | null = null;
  private active = 0;
  private faults: Record<PerfFault, number> = { js_error: 0, unhandled_rejection: 0, webgl_context_loss: 0 };

  constructor(
    private readonly emit: (data: TrackData) => void,
    /** The frame rate the game is aiming for now (quality.ts targetFps). */
    private readonly target: () => number,
    private readonly version: string,
  ) {}

  /** A frame drawn at `now` (ms); `active` while a match is being played on a visible page. */
  frame(now: number, active: boolean): void {
    if (this.hiddenAt !== null) {
      if (this.start !== null) this.start += Math.max(0, now - this.hiddenAt);
      this.hiddenAt = null;
    }
    if (!active) return void (this.last = null);
    this.start ??= now;
    if (this.last !== null) {
      const dt = now - this.last;
      this.times.push(dt);
      this.active += dt;
    }
    this.last = now;
    if (this.active >= WINDOW_MS) this.send(now);
  }

  /** The frames stopped without a frame saying so (the page hidden): the next one starts afresh. */
  gap(): void {
    this.last = null;
  }

  fault(kind: PerfFault): void {
    this.faults[kind]++;
  }

  /** The page is going away: what the window holds goes out if it is long enough to mean anything. */
  flush(now: number): void {
    this.gap();
    // kept for the next window (the page may come back), less the time it spends away
    if (this.active < MIN_PARTIAL_MS) return void (this.hiddenAt = now);
    this.send(now);
    this.start = null;
  }

  private send(now: number): void {
    const t = [...this.times].sort((a, b) => a - b);
    const n = t.length;
    const data: TrackData = {
      target_fps: this.target(),
      window_ms: Math.round(now - (this.start ?? now)),
      active_ms: Math.round(this.active),
      frame_count: n,
      fps_avg: r1((n * 1000) / this.active),
      fps_p10: r1(1000 / pct(t, 0.9)),
      frame_time_p50_ms: r1(pct(t, 0.5)),
      frame_time_p95_ms: r1(pct(t, 0.95)),
      frame_time_p99_ms: r1(pct(t, 0.99)),
      frame_time_max_ms: r1(t[n - 1]!),
      game_version: this.version,
    };
    for (const ms of OVER) data[`frames_over_${ms}ms`] = t.filter((x) => x > ms).length;
    data.js_error_count = this.faults.js_error;
    data.unhandled_rejection_count = this.faults.unhandled_rejection;
    data.webgl_context_loss_count = this.faults.webgl_context_loss;
    this.emit(data);
    this.times = [];
    this.start = this.last;
    this.active = 0;
    this.faults = { js_error: 0, unhandled_rejection: 0, webgl_context_loss: 0 };
  }
}
