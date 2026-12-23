// The gear that won matches of the arena and the expedition leave behind. Every won match counts one on,
// in the same write as what it dropped, and what drops comes out of that count and the save's salt: the
// page can be reloaded as often as anyone likes, the next match drops what it was always going to.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import { gearId, type Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { Prng } from '../../../sim/prng';

/** Where in the save's `stats` the won matches are counted. */
const COUNT = 'gear.rolls';

export class GearDrops {
  constructor(private readonly hub: MetaHub) {}

  start(): void {
    this.hub.bus.on('match', (m) => {
      const pct = m.mode === 'arena' ? E.arenaDrop : m.mode === 'exped' ? E.expedDrop : 0;
      if (m.won && pct && this.hub.gate.open('gear')) this.roll(pct);
    });
  }

  private roll(pct: number): void {
    const { hub } = this, { meta } = hub.save, n = meta.stats[COUNT] ?? 0;
    hub.wallet.grant(this.drop(meta.salt, n, pct), 'gear_drop', () => void (meta.stats[COUNT] = n + 1));
  }

  /** What won match number `n` drops at `pct` percent. The first one ever always drops: the slots have just
   *  opened and there is nothing to put in them. */
  drop(salt: number, n: number, pct: number): Reward[] {
    const rng = new Prng(seedOf(salt, 'gear.drop', n));
    if (!rng.chance(pct, 100) && n) return [];
    const slot = rng.int(E.slots);
    let at = rng.int(E.odds.reduce((a, b) => a + b, 0)), grade = 0;
    while (at >= E.odds[grade]!) at -= E.odds[grade++]!;
    return [{ k: 'gear', n: 1, id: gearId(slot, grade) }];
  }
}
