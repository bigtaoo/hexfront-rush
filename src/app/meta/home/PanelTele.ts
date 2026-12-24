// What the player opened in the meta game (D647): panel_open {id, via, ms} and page_turn {page, ms}.
// Each once a session, which is what says where players get to; past that only one that was slow to
// build, at most MAX_SLOW of them. `via` is what the player came from: the panel under it, else the
// page, else the game's own screen (the results). `ms` is the build alone, not the wait for a chunk.

import type { TrackData } from '../../../platform/types';
import type { Opened } from '../ui/PanelStack';

/** A build of more than this (ms) is told of every time. */
export const SLOW_MS = 100;
export const MAX_SLOW = 10;

export class PanelTele {
  private readonly told = new Set<string>();
  private slow = 0;

  constructor(private readonly track: (name: string, data: TrackData) => void, private readonly at: () => string) {}

  opened({ id, from, ms }: Opened): void {
    if (this.due(`panel ${id}`, ms)) this.track('panel_open', { id, via: from || this.at(), ms: Math.round(ms) });
  }

  turned(page: string, ms: number): void {
    if (this.due(`page ${page}`, ms)) this.track('page_turn', { page, ms: Math.round(ms) });
  }

  private due(what: string, ms: number): boolean {
    if (!this.told.has(what)) return !!this.told.add(what);
    return ms > SLOW_MS && this.slow++ < MAX_SLOW;
  }
}
