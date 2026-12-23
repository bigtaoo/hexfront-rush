// Who the player meets next. It is worked out from the save's own number and how many arena matches
// were counted, so closing the page, looking again or leaving the versus screen finds the same rival:
// nobody shops for a weaker one. How the rival plays (ai.ts AI_STYLES) is the seed's too and never the
// tier's: at one power the styles are not equally strong (docs/meta/calib.md), and a tier of nothing
// but turtles would be a wall.

import { Prng } from '../../../sim/prng';
import type { MetaRival } from '../core/metaRival';
import { Power } from '../core/power';
import { RivalLoadout, RIVAL_STYLES } from '../core/rivalLoadout';
import { seedOf } from '../core/seed';
import { KING, rivalPower, tierOf } from '../core/tierTable';
import { bigOf, Ladder, type ArenaRecord } from './Ladder';
import type { RivalNames } from './RivalNames';

/** Fineness of the roll that strays a rival's power. */
const FINE = 1000;
/** A rival's commander level, which decides nothing: about what a player has who got there. */
const LEVEL = { base: 4, rank: 2.4, stray: 7, max: 60 };

export class RivalMaker {
  constructor(private readonly names: RivalNames) {}

  next(salt: number, a: ArenaRecord): MetaRival {
    const n = a.wins + a.losses, seed = seedOf(salt, 'arena', n);
    const rng = new Prng(seed), rank = Ladder.facing(a);
    const want = rivalPower(rank, rng.int(FINE) / FINE);
    const side = RivalLoadout.forPower(want, rng.int(RIVAL_STYLES), seed), power = Power.of(side);
    const tier = a.promo ? rank : RivalMaker.near(rank, power);
    const level = Math.round(LEVEL.base + LEVEL.rank * tier + rng.int(LEVEL.stray));
    // a frame of a big tier they came through, or none: not everybody wears the best they have
    const frame = rng.int(bigOf(tier) + 1);
    return { ...side, name: this.names.pick(rng, a.names), frame, commander: Math.min(LEVEL.max, level), power, tier };
  }

  /** The tier shown is the one that power stands for, at most one away from the player's. */
  private static near(rank: number, power: number): number {
    let best = rank;
    for (const r of [rank - 1, rank + 1]) {
      if (r < 0 || r > KING) continue;
      if (Math.abs(tierOf(r).base - power) < Math.abs(tierOf(best).base - power)) best = r;
    }
    return best;
  }
}
