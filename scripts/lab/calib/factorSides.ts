// Two sides whose every field is none, half or all of what phase 5 and the relics can add, drawn on its
// own: what the weights of guard, raze, tower and income are fitted from beside the troops'
// (fitFactors.ts). The ends come up more often than the middle: they say the most a match.

import { Prng } from '../../../src/sim/prng';
import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';
import { drawn, type Case } from './calibCase';

/** Percent more, at half and at all of it. */
export const FACTORS = {
  hp: [8, 16], atk: [8, 16], income: [6, 12], tower: [30, 70], guard: [50, 130], raze: [30, 75],
} as const;
const HOW = [0, 0, 1, 2, 2];

/** `base`: percent on every troop, as in the rest of the player's sides (builds.ts `player`). */
function side(rng: Prng, base: number): Side {
  const at = (k: keyof typeof FACTORS): number => [0, ...FACTORS[k]][HOW[rng.int(HOW.length)]!]!;
  const hp = base + at('hp'), atk = base + at('atk'), wall = (k: 'tower' | 'guard'): number => base + at(k);
  return { unitHp: UNIT_KEYS.map(() => hp), unitAtk: UNIT_KEYS.map(() => atk), income: 100 + at('income'), tower: wall('tower'), guard: wall('guard'), raze: 100 + at('raze') };
}

export const factorCase = (base: number, salt: number): Case => drawn(`factors at ${base}`, `fact-${base}-${JSON.stringify(FACTORS).replace(/[^0-9]+/g, '-')}`, (i) => {
  const rng = new Prng((salt + i * 104729) >>> 0);
  return { a: side(rng, base), b: side(rng, base) };
});
