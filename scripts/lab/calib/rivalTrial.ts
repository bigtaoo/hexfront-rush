// The rival generator to put in rivalLoadout.ts's place, on a power formula of products
// (formulas.ts). A rival's buildings grow with its power the way a player's do, a style leaning on
// some of them; the troops then make up exactly what is missing. A rival under the standard side
// has a poorer income and nothing else: that is the one part a weakness of which is felt.

import { Prng } from '../../../src/sim/prng';
import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Formula } from './builds';
import type { Side } from '../loadoutArg';

/** By ai.ts AI_STYLES index: each part's multiplier is the rival's power to this. */
export const LEAN: readonly { castle: number; income: number; tower: number; guard: number; raze: number }[] = [
  { castle: 0.7, income: 0.12, tower: 0.7, guard: 0.8, raze: 0.15 }, // balanced
  { castle: 0.7, income: 0.25, tower: 0.9, guard: 0.7, raze: 0.05 }, // builder
  { castle: 0.4, income: 0.08, tower: 0.3, guard: 0.5, raze: 0.4 }, // warlord
  { castle: 1.2, income: 0.08, tower: 1.2, guard: 1.2, raze: 0 }, // turtle
  { castle: 0.5, income: 0.2, tower: 0.5, guard: 0.5, raze: 0.25 }, // gambler
];
const STRAY = 0.35, FLOOR = 50;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)));

export function rivalOf(f: Formula, power: number, style: number, seed: number): Side {
  const p = power / 1000;
  if (p <= 1) {
    let income = 100;
    while (income > FLOOR && Math.round(f({ income })) > power) income--;
    return income === 100 ? { style } : { style, income };
  }
  const l = LEAN[style]!, rng = new Prng(seed);
  const part = (e: number, hi = 400): number => clamp(100 * p ** e, 100, hi);
  const side: Side = { style };
  for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) {
    const v = part(l[k], k === 'raze' ? 200 : 400);
    if (v !== 100) side[k] = v;
  }
  const stray = Array.from({ length: 2 * UNIT_KEYS.length }, () => 1 + (STRAY * (rng.int(201) - 100)) / 100);
  const troops = (over: number): Side => {
    const row = (from: number): number[] => UNIT_KEYS.map((_, i) => clamp(100 + over * stray[from + i]!, 100, 400));
    return { ...side, unitHp: row(0), unitAtk: row(UNIT_KEYS.length) };
  };
  let lo = 0, hi = 800;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (Math.round(f(troops(mid))) <= power) lo = mid;
    else hi = mid;
  }
  const best = troops(lo);
  // the last few points, a percent on one troop at a time, passing over one that would be too much
  for (let i = 0; i < 2 * UNIT_KEYS.length && Math.round(f(best)) < power; i++) {
    const row = i % 2 ? best.unitAtk! : best.unitHp!, u = i >> 1, was = row[u]!;
    row[u] = Math.min(400, was + 1);
    if (Math.round(f(best)) > power) row[u] = was;
  }
  return best;
}
