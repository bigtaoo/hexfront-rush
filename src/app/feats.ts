// One match's feats of the two newest troops (D304), counted on the app's side from the engine's
// own events (the sim is only read, never changed): the health the player's healers gave back, and
// the enemy buildings their rams knocked down. A ram's blow is a `melee` with unit 'breaker'; when
// it is the last one, the engine emits the building's `bldDown` in the same tick, at the same spot
// (combat.ts damage, then troops.ts's melee), so a pair of them is one building razed by a ram.

import type { SimEvent } from '../sim/types';

export interface Feats {
  /** Health given back by the player's healers. */
  healed: number;
  /** Enemy buildings (the castle too) whose last blow was a ram's. */
  razed: number;
}

export const freshFeats = (): Feats => ({ healed: 0, razed: 0 });

/** What one tick's events add to `f` for team `me`. */
export function featEvents(events: readonly SimEvent[], me: number, f: Feats): void {
  let down: SimEvent[] | null = null;
  for (const e of events) {
    if (e.type === 'heal' && e.team === me) f.healed += e.amount ?? 0;
    else if (e.type === 'bldDown' && e.team !== me) (down ??= []).push(e);
  }
  if (!down) return;
  for (const e of events) {
    if (e.type !== 'melee' || e.team !== me || e.unit !== 'breaker') continue;
    const i = down.findIndex((d) => d.x === e.x && d.y === e.y);
    if (i < 0) continue;
    down.splice(i, 1);
    f.razed++;
  }
}
