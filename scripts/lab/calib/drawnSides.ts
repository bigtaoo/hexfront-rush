// Two sides drawn at random, every field on its own: the design the weights are fitted from
// (logit.ts). One match says something about every field at once, which one field at a time cannot,
// and the fields meet in the mixtures the game will make of them.

import { Prng } from '../../../src/sim/prng';
import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';
import { drawn, type Case } from './calibCase';

export interface Spread {
  /** Both sides' troops are this much over standard before anything is drawn, percent. */
  base: number;
  /** A side's troops as a whole, and each troop on its own, are up to this factor over the base. */
  army: number;
  troop: number;
  /** The most each of the rest is drawn at, percent. */
  castle: number;
  income: number;
  tower: number;
  guard: number;
  raze: number;
  /** The most gold; watchtowers and an opening barracks come up in one side out of four each. */
  gold: number;
}

function side(rng: Prng, s: Spread): Side {
  const upTo = (hi: number): number => (100 * hi ** (rng.int(10001) / 10000));
  const whole = (hi: number): number => Math.round(upTo(hi / 100));
  const hpAll = upTo(s.army) / 100, atkAll = upTo(s.army) / 100;
  const list = (all: number): number[] => UNIT_KEYS.map(() => Math.min(400, Math.round((s.base * all * upTo(s.troop)) / 100)));
  const out: Side = { unitHp: list(hpAll), unitAtk: list(atkAll) };
  out.castle = whole(s.castle);
  out.income = whole(s.income);
  out.tower = whole(s.tower);
  out.guard = whole(s.guard);
  out.raze = whole(s.raze);
  out.gold = 60 + rng.int(s.gold - 59);
  if (!rng.int(4)) out.towers = 1 + rng.int(2);
  if (!rng.int(4)) out.barracks = rng.int(4);
  return out;
}

export function randomCase(name: string, s: Spread, salt: number): Case {
  return drawn(name, `rand-${name}-${Object.values(s).join('-')}`, (i) => {
    const rng = new Prng((salt + i * 104729) >>> 0);
    return { a: side(rng, s), b: side(rng, s) };
  });
}

export const LOW: Spread = { base: 100, army: 1.25, troop: 1.35, castle: 200, income: 130, tower: 200, guard: 200, raze: 130, gold: 160 };
export const HIGH: Spread = { ...LOW, base: 170 };
