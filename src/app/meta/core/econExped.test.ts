import { describe, expect, it } from 'vitest';
import { ExpedRun } from '../../../../scripts/lab/econExped';
import { BUFFS, buffed } from '../exped/buffs';
import { EXPED_ECONOMY as E } from './economy/exped';
import type { MetaSide } from './loadoutDraft';
import { Power } from './power';

const SIDES: MetaSide[] = [{}, { castle: 140, gold: 80, income: 112, tower: 130, guard: 145, raze: 106, unitAtk: new Array<number>(10).fill(125), unitHp: new Array<number>(10).fill(130) }];

describe('the simulation’s expedition', () => {
  it('fights with the game’s own side, whatever was taken', () => {
    const all = BUFFS.map((_, i) => i);
    for (const side of SIDES) {
      for (const taken of [[], ...all.map((i) => [i]), ...all.map((i) => [i, i]), [0, 1, 3, 4], [5, 2, 0, 1]]) {
        const run = new ExpedRun();
        run.castle = 60;
        taken.forEach((i) => run.take(i));
        const castle = Math.max(E.castleMin, Math.round(((side.castle ?? 100) * run.castle) / 100));
        expect(run.castle).toBe(Math.min(100, 60 + E.buffs.heal * taken.filter((i) => BUFFS[i] === 'heal').length));
        expect(run.power(side), String(taken)).toBe(Power.of(buffed({ ...side, castle }, taken)));
      }
    }
  });

  it('meets the tier’s rival, or one by the player’s own power when that is more', () => {
    const run = new ExpedRun();
    E.rivals.forEach((pct, n) => {
      expect(run.foe(n, 1500, 1000)).toBeCloseTo(15 * pct);
      expect(run.foe(n, 1000, 2000)).toBeCloseTo((20 * E.own * pct) / 100);
      // past the top tier the percent of their own goes up, and no further than the table's
      expect(run.foe(n, 3480, E.strong.to)).toBeCloseTo((E.strong.to * E.strong.own * pct) / 1e4);
      expect(run.foe(n, 3480, 2 * E.strong.to)).toBeCloseTo((2 * E.strong.to * E.strong.own * pct) / 1e4);
    });
  });

  it('carries the wounds on, never under the least, and mends only what is hurt', () => {
    const run = new ExpedRun(), seen: number[] = [];
    const pick = (w: readonly number[]): number => (seen.push(w[BUFFS.indexOf('heal')]!), 0);
    run.won(100, false, pick);
    run.won(50, false, pick);
    run.won(0, true, pick);
    expect([seen, run.castle, run.taken]).toEqual([[0, 1], E.castleMin, [0, 0]]);
  });
});
