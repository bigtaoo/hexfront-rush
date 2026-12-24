// One run of the expedition as the simulation plays it: whom each fight is against, and what the
// castle's wounds and the buffs taken make of the player's side. The numbers are the game's table; the
// sums are the game's own (exped/exped.ts, exped/buffs.ts), written again because node cannot load
// those classes; core/econExped.test.ts holds the two against each other.

import { STD_GOLD, type MetaSide } from '../../src/app/meta/core/loadoutDraft';
import { Power } from '../../src/app/meta/core/power';
import { foeBase } from '../../src/app/meta/exped/foeBase';
import { UNIT_KEYS } from '../../src/sim/rules';
import { T } from './econTables';

const FULL = 100;
/** What the winner's castle has left, percent, and in how many of a hundred wins. Measured: 36,464
 *  matches of `calib` on engine 44 (its rows' `lowA` / `lowB`), 92% of them without a scratch. */
export const LEFT = [[0, 5], [51, 1], [80, 1], [96, 1], [FULL, 92]] as const;
/** The buffs in the order of BUFFS (exped/buffs.ts), by place: the repair is never drawn with
 *  nothing to mend. */
const KINDS = 6, HEAL = 2;

export class ExpedRun {
  castle = FULL;
  readonly taken: number[] = [];

  /** The rival of fight `n` (from 0): `base` the player's small tier's, `own` the power they have at
   *  home, without wounds and buffs. */
  foe(n: number, base: number, own: number): number {
    return (foeBase(base, own) * T.exped.rivals[n]!) / 100;
  }

  /** The side the next fight is played with. */
  side(mine: MetaSide): MetaSide {
    const b = T.exped.buffs, times = (i: number, by: number): number => this.taken.filter((t) => t === i).length * by;
    const guard = times(3, b.guard);
    return {
      ...mine,
      castle: Math.max(T.exped.castleMin, Math.round(((mine.castle ?? FULL) * this.castle) / FULL)),
      gold: (mine.gold ?? STD_GOLD) + times(0, b.gold),
      unitAtk: (mine.unitAtk ?? UNIT_KEYS.map(() => FULL)).map((v) => v + times(1, b.army)),
      guard: (mine.guard ?? FULL) + guard,
      tower: (mine.tower ?? FULL) + guard,
      raze: (mine.raze ?? FULL) + times(4, b.wreck),
      income: (mine.income ?? FULL) + times(5, b.income),
    };
  }
  power(mine: MetaSide): number {
    return Power.of(this.side(mine));
  }

  /** After a fight won with `left` percent of the castle standing: a card turned blind, so any buff
   *  that can lie there is as likely as another. `last`: nothing follows, and there is no card. */
  won(left: number, last: boolean, pick: (weights: readonly number[]) => number): void {
    this.castle = Math.max(T.exped.castleMin, Math.min(FULL, Math.round((this.castle * left) / FULL)));
    if (last) return;
    this.take(pick(Array.from({ length: KINDS }, (_, i) => (i === HEAL && this.castle >= FULL ? 0 : 1))));
  }

  take(i: number): void {
    this.taken.push(i);
    if (i === HEAL) this.castle = Math.min(FULL, this.castle + T.exped.buffs.heal);
  }
}
