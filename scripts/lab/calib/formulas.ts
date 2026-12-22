// Power formulas to put to the test (accept.ts), kept here so that a trial never touches the game's
// own (src/app/meta/core/power.ts). `draft` is the game's; the others are what the fits suggest.

import { UNIT_KEYS, UNITS } from '../../../src/sim/rules';
import { Power } from '../../../src/app/meta/core/power';
import type { Formula } from './builds';

/** The weights of a formula in the game's own shape: 1000 x (1 + the sum of weight x (m - 1)). */
export interface Weights {
  units: number;
  /** Each troop's say, in UNIT_KEYS order; and hp's share of a troop's strength (the rest is damage's). */
  say: readonly number[];
  hpShare: number;
  castle: number;
  income: number;
  tower: number;
  guard: number;
  raze: number;
  gold10: number;
  towers: number;
  barracks: readonly number[];
}

/** `mult`: the parts multiply (each m to the power of its weight) instead of adding up. */
export const formula = (w: Weights, mult: boolean): Formula => (s) => {
  const sum = w.say.reduce((a, b) => a + b, 0);
  const troops = UNIT_KEYS.reduce((a, _, i) => a + w.say[i]! * ((s.unitHp?.[i] ?? 100) / 100) ** w.hpShare * ((s.unitAtk?.[i] ?? 100) / 100) ** (1 - w.hpShare), 0) / sum;
  const parts: [number, number][] = [[w.units, troops], ...(['castle', 'income', 'tower', 'guard', 'raze'] as const).map((k): [number, number] => [w[k], (s[k] ?? 100) / 100])];
  const flat = (w.gold10 * ((s.gold ?? 60) - 60)) / 10 + w.towers * (s.towers ?? 0) + ((s.barracks ?? -1) >= 0 ? w.barracks[s.barracks!]! : 0);
  if (mult) return 1000 * parts.reduce((a, [k, m]) => a * m ** k, 1) * Math.exp(flat);
  return 1000 * (1 + parts.reduce((a, [k, m]) => a + k * (m - 1), 0) + flat);
};

/** The draft's say of a troop is its rarity's; the fit's is each troop's own, leant
 *  towards the common ones as the matches of one rarity against all ten asked (suite `sources`). */
const RARITY = UNIT_KEYS.map((k) => [4, 3, 2, 1.5][UNITS[k].rarity]!);
const FITTED = [4.5, 8.5, 3, 4, 4.5, 2, 1.5, 3, 1.5, 1];
const REST = { castle: 0.02, tower: 0.12, guard: 0.02, raze: 0.03, gold10: 0.001, towers: 0.005, barracks: [0.002, 0.004, 0.008, 0.012] };

export const FORMULAS: Record<string, Formula> = {
  draft: (s) => Power.of(s),
  sum: formula({ units: 1.45, say: RARITY, hpShare: 0.5, income: 1, ...REST }, false),
  product: formula({ units: 1.45, say: RARITY, hpShare: 0.5, income: 1, ...REST }, true),
  final: formula({ units: 1.45, say: FITTED, hpShare: 0.45, income: 1, ...REST }, true),
};
