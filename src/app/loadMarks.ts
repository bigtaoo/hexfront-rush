// load_stage (D349): the start's stretches as each ends, with the ms since the page opened, sent
// at once: bridge (the portal's SDK answered), code (the game's code is in), art (the first atlas
// pages and the renderer), ready (the start is over; game_ready follows with the first frame,
// readySignal.ts). The platform's own counts say how many pages opened and how many sent
// game_ready, not where in between the others were lost; the last stage a session sent says it.

import type { TrackData } from '../platform/types';

export type LoadStage = 'bridge' | 'code' | 'art' | 'ready';

export class LoadMarks {
  private readonly done = new Set<LoadStage>();

  constructor(
    private readonly emit: (name: string, data: TrackData) => void,
    private readonly version: string,
    private readonly now: () => number = () => performance.now(),
    /** The line's kind as the browser calls it ('4g', '3g', ...), '' where it does not say. */
    private readonly net: () => string = () => (globalThis.navigator as (Navigator & { connection?: { effectiveType?: string } }) | undefined)?.connection?.effectiveType ?? '',
  ) {}

  /** `stage` ended now (once each). */
  mark(stage: LoadStage): void {
    if (this.done.has(stage)) return;
    this.done.add(stage);
    this.emit('load_stage', { stage, ms: Math.round(this.now()), net: this.net(), game_version: this.version });
  }
}
