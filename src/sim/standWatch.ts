// Standing still with somewhere to be (the rule of scripts/lab/stuck.ts): which troops have barely
// moved for eight seconds without a fight to show for it. Read-only, like unitDebug.ts, whose
// standKind it asks.

import type { Engine } from './engine';
import { dist } from './fixed';

/** Eight seconds, less than a fifth of a tile, and fewer than 30 ticks in reach of a target. */
export const STAND_WIN = 240, STAND_MOVED = 300, STAND_FIGHT = 30;

interface Stand {
  x: number;
  y: number;
  t: number;
  fight: number;
}

/** Feed it every tick (`see`), ask it who is stuck: a troop that has covered under STAND_MOVED in
 *  STAND_WIN ticks while it was not fighting.
 *  Ticks it was not fed (a seek back, or one forward that ran ticks without it) start it afresh:
 *  a window spanning them would count positions far apart in time as one tick apart. */
export class StandWatch {
  private readonly by = new Map<number, Stand>();
  private last = -1;

  see(e: Engine): void {
    if (e.tick === this.last) return;
    if (this.last >= 0 && e.tick !== this.last + 1) this.by.clear();
    this.last = e.tick;
    const live = new Set<number>();
    for (const u of e.units) {
      if (!u.alive) continue;
      live.add(u.id);
      let r = this.by.get(u.id);
      if (!r || dist(u.x - r.x, u.y - r.y) > STAND_MOVED) {
        this.by.set(u.id, { x: u.x, y: u.y, t: e.tick, fight: 0 });
        continue;
      }
      if (e.unitDebug.standKind(u) === 'fight') r.fight++;
    }
    for (const id of this.by.keys()) if (!live.has(id)) this.by.delete(id);
  }

  /** Ticks `id` has stood stuck (0 when it is not). */
  stuckFor(id: number): number {
    const r = this.by.get(id);
    if (!r || this.last - r.t < STAND_WIN || r.fight >= STAND_FIGHT) return 0;
    return this.last - r.t;
  }
}
