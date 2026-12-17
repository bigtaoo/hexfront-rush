// Troops of a kind on one tile drawn as one (squads.ts, D215).

import { describe, expect, it } from 'vitest';
import type { Unit } from '../sim/types';
import { TICK_RATE } from '../sim/fixed';
import { BIRTH_MAX } from './birth';
import { MERGE_S, mergeStep, SQUAD_MIN, Squads } from './squads';
import { tagW, TAG_H } from './squadTag';

const OLD = Math.ceil(BIRTH_MAX * TICK_RATE) + 1;
const troop = (id: number, tile: number, team = 1, type: Unit['type'] = 'militia', bornT = 0): Unit =>
  ({ kind: 'unit', id, tile, team, type, bornT, alive: 1 }) as Unit;

const parts = (sq: Squads, units: Unit[], tick = OLD): number[] => {
  sq.count(units, tick);
  const out = units.map((u, i) => sq.part(i, u.id));
  sq.end();
  return out;
};

describe('a squad', () => {
  it('is two or more of one kind and side on one tile, led by the lowest id with the count', () => {
    const sq = new Squads();
    sq.size(10);
    expect(SQUAD_MIN).toBe(2);
    expect(parts(sq, [troop(7, 2), troop(4, 2), troop(9, 2)])).toEqual([-1, 3, -1]);
    expect(parts(sq, [troop(7, 2), troop(4, 2)])).toEqual([-1, 2]);
    expect(parts(sq, [troop(7, 2)])).toEqual([0]);
  });

  it('does not mix tiles, sides or kinds', () => {
    const sq = new Squads();
    sq.size(10);
    const us = [troop(1, 2), troop(3, 3), troop(4, 2, 2), troop(5, 2, 1, 'bowman')];
    expect(parts(sq, us)).toEqual([0, 0, 0, 0]);
  });

  it('leaves out troops still in their birth light, the dead and those on no tile', () => {
    const sq = new Squads();
    sq.size(10);
    const us = [troop(1, 2), troop(3, 2, 1, 'militia', OLD), troop(4, -1), troop(6, -1)];
    const dead = troop(5, 2);
    dead.alive = 0;
    expect(parts(sq, [...us, dead])).toEqual([0, 0, 0, 0, 0]);
  });

  it('starts every frame from nothing', () => {
    const sq = new Squads();
    sq.size(10);
    const us = [troop(1, 2), troop(2, 2), troop(3, 2)];
    for (let k = 0; k < 4; k++) expect(parts(sq, us)).toEqual([3, -1, -1]);
    expect(parts(sq, us.slice(0, 1))).toEqual([0]);
  });

  it('a troop fades in and out of its squad over MERGE_S', () => {
    let a = 1;
    for (let t = 0; t < MERGE_S * 0.9; t += 1 / 60) a = mergeStep(a, 0, 1 / 60);
    expect(a).toBeGreaterThan(0);
    for (let k = 0; k < 6; k++) a = mergeStep(a, 0, 1 / 60);
    expect(a).toBe(0);
    expect(mergeStep(0, 1, 1)).toBe(1);
  });

  it('the count tag grows with its digits and stays smaller than a tile', () => {
    expect(tagW(12)).toBeGreaterThan(tagW(5));
    expect(tagW(99)).toBeLessThan(1);
    expect(TAG_H).toBeGreaterThanOrEqual(0.28);
  });
});

describe("a squad's bar (D312)", () => {
  it("is the whole squad's health and its latest hit, not the leader's own", () => {
    const sq = new Squads();
    sq.size(10);
    const a = { ...troop(4, 2), hp: 80, maxhp: 80, hitT: 10 } as Unit;
    const b = { ...troop(7, 2), hp: 20, maxhp: 80, hitT: 50 } as Unit;
    sq.count([a, b], OLD + 60);
    expect(sq.part(0, 4)).toBe(2);
    expect(sq.squadHp(0)).toBeCloseTo(100 / 160);
    expect(sq.squadHit(0)).toBe(50);
    sq.end();
  });
});
