// The rolling by itself: the guarantee from any start, the odds by the table over many pulls, the same
// pull twice, ten as ten singles, and a pool that is not the troops'.

import { describe, expect, it } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { freshSave } from '../../save';
import { RECRUIT_ECONOMY as E } from '../core/economy/recruit';
import pool from './pool';
import { poolsOf, POOLS } from './poolList';
import type { Pool } from '../core/poolType';
import { chance, pullsLeft, realShare, roll } from './roll';

/** A save's numbers after `n` pulls, `pity` of them since the last legendary one. */
function at(salt: number, n = 0, pity = 0) {
  const { meta: m } = freshSave();
  m.salt = salt;
  m.pull = { n, pity, freeDay: -1 };
  return m;
}

/** As the phase-4 session will write one: a whole piece now and then, else shards. */
const RELICS: Pool = {
  id: 'relics', system: 'relics', save: 'relicPull', seed: 'relicPull', one: 150, ten: 1500, freeDaily: 0, pity: 20,
  lots: [
    { weight: 94, rarity: 0, prizes: [{ give: { k: 'shard', n: 3 } }] },
    { weight: 6, rarity: 3, prizes: [1, 2, 3, 4, 5].map((id) => ({ give: { k: 'relic', id, n: 1 } })) },
  ],
  words: { name: 'a', sure: 'b', next: 'c', rules: ['d'] },
};

describe('the troops\' pool', () => {
  it('has chances that come to a hundred, whole numbers all', () => {
    expect(E.odds.reduce((a: number, b) => a + b, 0)).toBe(100);
    expect(E.odds.every((n) => Number.isInteger(n) && n > 0)).toBe(true);
    expect(pool.lots.reduce((a, l) => a + chance(pool, l), 0)).toBeCloseTo(1, 12);
  });

  it('holds every troop once, under its own rarity, with the cards of the table', () => {
    const all = pool.lots.flatMap((l) => l.prizes.map((p) => ({ ...p.give, rarity: l.rarity })));
    expect(all.map((p) => p.id).sort((a, b) => a! - b!)).toEqual(UNIT_KEYS.map((_, i) => i));
    for (const p of all) expect([p.k, p.rarity, p.n]).toEqual(['card', UNITS[UNIT_KEYS[p.id!]!].rarity, E.cards[p.rarity]]);
    expect(pool.lots.every((l) => l.prizes.length > 0)).toBe(true);
  });
});

describe('the guarantee', () => {
  it('has a legendary one in any thirty pulls in a row, whatever the start', () => {
    for (let salt = 1; salt <= 40; salt++) {
      const { list } = roll(pool, at(salt), 2000);
      let run = 0;
      for (const r of list) {
        run = r.top ? 0 : run + 1;
        expect(run).toBeLessThan(E.pity);
      }
    }
    for (let pity = 0; pity < E.pity; pity++) {
      for (let n = 0; n < 50; n++) {
        const first = roll(pool, at(3, n, pity), E.pity).list.findIndex((r) => r.top);
        expect(first >= 0 && first < E.pity - pity).toBe(true);
      }
    }
  });

  it('counts down on the screen to the pull that brings it, and starts over after it', () => {
    expect([0, 1, 28, 29].map((p) => pullsLeft(pool, p))).toEqual([30, 29, 2, 1]);
    const sure = roll(pool, at(5, 7, 29), 1);
    expect([sure.list[0]!.top, sure.pity]).toEqual([true, 0]);
  });

  it('is due at once with a count no save should have', () => {
    expect(pullsLeft(pool, 5000)).toBe(1);
    expect(roll(pool, at(5, 7, 5000), 1)).toMatchObject({ list: [{ top: true }], pity: 0 });
  });
});

describe('a hundred thousand pulls and more', () => {
  const N = 400_000;
  const by = [0, 0, 0, 0], troops = UNIT_KEYS.map(() => 0);
  for (let salt = 1; salt <= 200; salt++) {
    for (const r of roll(pool, at(salt * 7919), N / 200).list) {
      by[r.lot.rarity]!++;
      troops[r.prize.give.id!]!++;
    }
  }

  it('gives each rarity its share, the legendary one what the guarantee makes of it', () => {
    const real = realShare(pool), rest = (1 - real) / (1 - E.odds[3] / 100);
    expect(by[3]! / N).toBeCloseTo(real, 2);
    expect(Math.abs(by[3]! / N - real)).toBeLessThan(0.0015);
    for (const r of [0, 1, 2]) expect(Math.abs(by[r]! / N - (E.odds[r]! / 100) * rest)).toBeLessThan(0.003);
  });

  it('gives every troop of a rarity as often as the next', () => {
    UNIT_KEYS.forEach((k, u) => {
      const r = UNITS[k].rarity, mates = UNIT_KEYS.filter((x) => UNITS[x].rarity === r).length;
      expect(Math.abs((troops[u]! * mates) / by[r]! - 1)).toBeLessThan(0.05);
    });
  });

  it('says so for whoever writes it down', () => {
    // docs/meta/recruit.md and the odds panel name this number
    expect(realShare(pool)).toBeCloseTo(0.0501, 4);
  });
});

describe('the same pull', () => {
  it('is the same card again, and another for another save or the next pull', () => {
    expect(roll(pool, at(9, 4, 2), 10)).toEqual(roll(pool, at(9, 4, 2), 10));
    const ids = (salt: number, n: number) => roll(pool, at(salt, n), 10).list.map((r) => r.prize.give.id);
    expect(ids(9, 0)).not.toEqual(ids(10, 0));
    expect(ids(9, 0)).not.toEqual(ids(9, 10));
  });

  it('changes nothing it was given', () => {
    const m = at(9, 4, 2), was = structuredClone(m);
    roll(pool, m, 10);
    expect(m).toEqual(was);
  });

  it('is the same in a ten as one by one, from any count', () => {
    for (let pity = 0; pity < E.pity; pity++) {
      const ten = roll(pool, at(11, 100, pity), 10), m = at(11, 100, pity);
      const ones = Array.from({ length: 10 }, () => {
        const one = roll(pool, m, 1);
        m.pull.n++;
        m.pull.pity = one.pity;
        return one.list[0];
      });
      expect([ones, m.pull.pity]).toEqual([ten.list, ten.pity]);
    }
  });
});

describe('another pool', () => {
  it('rolls by its own record, lots and guarantee', () => {
    const m = at(4, 3, 3);
    m.relicPull = { n: 0, pity: 19, freeDay: -1 };
    const { list } = roll(RELICS, m, 4000);
    expect([list[0]!.top, list[0]!.prize.give.k]).toEqual([true, 'relic']);
    expect(new Set(list.map((r) => r.prize.give.k))).toEqual(new Set(['shard', 'relic']));
    expect(Math.abs(list.filter((r) => r.top).length / 4000 - realShare(RELICS))).toBeLessThan(0.012);
  });

  it('is found by its file alone, after the troops\'', () => {
    expect(POOLS[0]).toBe(pool);
    expect(poolsOf({ '../relics/pool.ts': { default: RELICS }, './pool.ts': { default: pool } })).toEqual([pool, RELICS]);
  });

  it('may not share a record or a seed with one there is', () => {
    const with2 = (o: Partial<Pool>) => () => poolsOf({ a: { default: pool }, b: { default: { ...RELICS, ...o } } });
    expect(with2({ save: 'pull' })).toThrow('save');
    expect(with2({ seed: 'pull' })).toThrow('seed');
    expect(with2({ id: 'units' })).toThrow('id');
  });
});
