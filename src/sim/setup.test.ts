// A match's setup (setup.ts): the ranges every field is clamped to, and the strict check a replay
// from outside has to pass. The ranges are hand-written numbers that have to agree with tables in
// other files, and clamping is silent — an out-of-range value does not throw, it quietly becomes
// something else. That cost a day of AI experiments once: a fifth style pushed onto AI_STYLES was
// clamped back to the fourth, so four sweeps returned the same numbers. These tests tie the
// ranges to the tables, so growing a table without widening its range is a red test, not a lie.

import { describe, expect, it } from 'vitest';
import { AI_STYLES } from './ai';
import type { LoadoutSide } from '../app/meta/core/loadoutSide';
import { RARITY, UNIT_KEYS } from './rules';
import { AI_SKILL_MAX, AI_SKILL_STD, hasLoadout, LIMIT_MAX, LIMIT_MIN_AFTER_SIEGE, makeConfig, onlineConfig, parseConfig, sideSetup, STD_LIMIT, STD_SIEGE, UNIT_COUNT } from './setup';

describe('the ranges agree with the tables they stand for', () => {
  it('every AI style is reachable', () => {
    for (let i = 0; i < AI_STYLES.length; i++) expect(sideSetup({ style: i }).style).toBe(i);
    // and one past the end is not: that is the clamp, and it is why this test exists
    expect(sideSetup({ style: AI_STYLES.length }).style).toBe(AI_STYLES.length - 1);
  });

  it('every skill up to AI_SKILL_MAX is reachable, and the standard one is in range', () => {
    for (let i = 0; i <= AI_SKILL_MAX; i++) expect(sideSetup({ skill: i }).skill).toBe(i);
    expect(sideSetup().skill).toBe(AI_SKILL_STD);
    expect(AI_SKILL_STD).toBeLessThanOrEqual(AI_SKILL_MAX);
  });

  it('a starting barracks of any rarity is reachable, and -1 means none', () => {
    for (let i = 0; i < RARITY.length; i++) expect(sideSetup({ barracks: i }).barracks).toBe(i);
    expect(sideSetup().barracks).toBe(-1);
    expect(sideSetup({ barracks: RARITY.length }).barracks).toBe(RARITY.length - 1);
  });
});

describe('sideSetup', () => {
  it('fills in the standard side when nothing is asked for', () => {
    expect(sideSetup()).toEqual({ skill: AI_SKILL_STD, style: 0, gold: 60, castle: 100, income: 100, barracks: -1, towers: 0, luck: -1 });
  });

  it('truncates toward zero and clamps, and ignores what is not a number', () => {
    expect(sideSetup({ gold: 99.9 }).gold).toBe(99);
    expect(sideSetup({ gold: -5 }).gold).toBe(0);
    expect(sideSetup({ castle: 999999 }).castle).toBe(1000);
    expect(sideSetup({ income: NaN }).income).toBe(100);
    expect(sideSetup({ income: Infinity }).income).toBe(100);
    expect(sideSetup({ gold: undefined }).gold).toBe(60);
  });
});

describe('makeConfig', () => {
  it('keeps the seed as a uint32 and both sides full', () => {
    const c = makeConfig({ seed: -1 });
    expect(c.seed).toBe(0xffffffff);
    expect(c.blue).toEqual(sideSetup());
    expect(c.red).toEqual(sideSetup());
    expect(c.aiBlue).toBe(false);
    expect(c.siege).toBe(STD_SIEGE);
  });

  it('clamps the siege to its range', () => {
    expect(makeConfig({ seed: 1, siege: 1 }).siege).toBe(60);
    expect(makeConfig({ seed: 1, siege: 99999 }).siege).toBe(LIMIT_MAX - LIMIT_MIN_AFTER_SIEGE);
  });

  it('never lets the clock run out before the siege has had three minutes', () => {
    // the standard limit: eight minutes, or four past an early siege, but never under three past it
    expect(makeConfig({ seed: 1 }).limit).toBe(STD_LIMIT);
    expect(makeConfig({ seed: 1, siege: 120 }).limit).toBe(360);
    expect(makeConfig({ seed: 1, siege: 600 }).limit).toBe(600 + LIMIT_MIN_AFTER_SIEGE);
    // a set limit is kept when it leaves the siege room, else held back to three minutes past it
    expect(makeConfig({ seed: 1, siege: 120, limit: 300 }).limit).toBe(300);
    expect(makeConfig({ seed: 1, limit: 300 }).limit).toBe(STD_SIEGE + LIMIT_MIN_AFTER_SIEGE);
    const most = makeConfig({ seed: 1, siege: 99999, limit: 99999 });
    expect(most.limit).toBe(LIMIT_MAX);
    expect(most.limit - most.siege).toBe(LIMIT_MIN_AFTER_SIEGE);
  });
});

describe('parseConfig: a config from outside', () => {
  const good = makeConfig({ seed: 7, aiBlue: true, blue: { gold: 120 } });

  it('takes a config it made itself, unchanged', () => {
    expect(parseConfig(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it('takes a side left out entirely as the standard one', () => {
    const c = parseConfig({ seed: 7, aiBlue: false, aiRed: true });
    expect(c?.blue).toEqual(sideSetup());
    expect(c?.siege).toBe(STD_SIEGE);
  });

  it('refuses a field out of range rather than clamping it', () => {
    // the difference that matters: sideSetup trusts its caller, parseConfig does not
    expect(sideSetup({ gold: 99999 }).gold).toBe(5000);
    expect(parseConfig({ ...good, blue: { ...good.blue, gold: 99999 } })).toBeNull();
    expect(parseConfig({ ...good, blue: { ...good.blue, style: AI_STYLES.length } })).toBeNull();
    expect(parseConfig({ ...good, siege: 1 })).toBeNull();
    // a clock that runs out before the siege has had three minutes is no config makeConfig makes
    expect(parseConfig({ ...good, siege: 360, limit: 360 + LIMIT_MIN_AFTER_SIEGE - 1 })).toBeNull();
    expect(parseConfig({ ...good, siege: 360, limit: 360 + LIMIT_MIN_AFTER_SIEGE })?.limit).toBe(360 + LIMIT_MIN_AFTER_SIEGE);
  });

  it('refuses a half-written side, a wrong type and a non-object', () => {
    expect(parseConfig({ ...good, blue: { gold: 60 } })).toBeNull();
    expect(parseConfig({ ...good, blue: null })).toBeNull();
    expect(parseConfig({ ...good, blue: [] })).toBeNull();
    expect(parseConfig({ ...good, aiBlue: 1 })).toBeNull();
    expect(parseConfig({ ...good, seed: 1.5 })).toBeNull();
    expect(parseConfig(null)).toBeNull();
    expect(parseConfig([])).toBeNull();
    expect(parseConfig('{}')).toBeNull();
  });
});

describe('the opening hold (the tutorial’s, engine.ts holding)', () => {
  it('is left out of a config without it, so every other match hashes as before', () => {
    expect('hold' in makeConfig({ seed: 1 })).toBe(false);
    expect('hold' in makeConfig({ seed: 1, hold: 0 })).toBe(false);
    expect(makeConfig({ seed: 1, hold: 45 }).hold).toBe(45);
    expect(makeConfig({ seed: 1, hold: 9999 }).hold).toBe(120);
  });

  it('comes back from a replay as it went, and out of range is refused', () => {
    const held = makeConfig({ seed: 7, hold: 45 });
    expect(parseConfig(JSON.parse(JSON.stringify(held)))).toEqual(held);
    expect(parseConfig({ ...held, hold: 121 })).toBeNull();
    expect(parseConfig({ ...held, hold: 1.5 })).toBeNull();
    expect('hold' in parseConfig({ ...held, hold: 0 })!).toBe(false);
  });
});

describe('the loadout (D370)', () => {
  const std = new Array<number>(UNIT_COUNT).fill(100);
  const grown = { unitHp: std.map((x, i) => x + 6 * i), unitAtk: std.map((x, i) => x + i), tower: 130, guard: 175, raze: 112, trait: std.map((_, i) => 1 + (i % 3)), relic: 4, relicLv: 7, lead: 5 };
  const KEYS = ['unitHp', 'unitAtk', 'tower', 'guard', 'raze', 'trait', 'relic', 'relicLv', 'lead'] as const;

  it('has one entry per troop', () => {
    expect(UNIT_COUNT).toBe(UNIT_KEYS.length);
  });

  it('takes what the app compiles, on the side it is given to', () => {
    const side: LoadoutSide = grown; // the type is the check: every field the app writes has a place here
    const c = makeConfig({ seed: 1, blue: { gold: 80, ...side } });
    expect(c.blue).toMatchObject({ gold: 80, ...grown });
    expect(c.red).toEqual(sideSetup());
    expect(c.blue.unitHp).not.toBe(grown.unitHp); // a copy: the app's list may go on changing
    expect([hasLoadout(c), hasLoadout(makeConfig({ seed: 1 }))]).toEqual([true, false]);
  });

  it('leaves each field out at its standard value, so a match without one hashes as before', () => {
    const plain = { unitHp: std, unitAtk: std, tower: 100, guard: 100, raze: 100, trait: std.map(() => 0), relic: 0, relicLv: 0, lead: 0 };
    expect(Object.keys(sideSetup(plain))).toEqual(Object.keys(sideSetup()));
    expect(Object.keys(parseConfig({ ...makeConfig({ seed: 1 }), blue: { ...sideSetup(), ...plain } })!.blue)).toEqual(Object.keys(sideSetup()));
    for (const k of KEYS) {
      const one = sideSetup({ ...plain, [k]: grown[k] });
      expect(KEYS.filter((x) => x in one)).toEqual([k]);
    }
  });

  it('clamps and truncates a number, and takes the standard for what is none', () => {
    expect(sideSetup({ tower: 99, guard: 401, raze: 999, relic: -3, relicLv: 1e9, lead: 21 })).toEqual({ ...sideSetup(), guard: 400, raze: 200, relicLv: 100, lead: 20 });
    expect([sideSetup({ lead: 4.9 }).lead, 'lead' in sideSetup({ lead: -2 }), 'lead' in sideSetup({ lead: NaN })]).toEqual([4, false, false]);
    expect(sideSetup({ tower: 150.9 }).tower).toBe(150);
    for (const bad of [NaN, Infinity, '150', null, [150], {}]) expect(sideSetup({ tower: bad as number })).toEqual(sideSetup());
  });

  it('clamps a list entry by entry, but takes a broken list as standard whole', () => {
    expect(sideSetup({ unitHp: [0, 9999, 150.9, ...std.slice(3)] }).unitHp).toEqual([100, 400, 150, ...std.slice(3)]);
    const hole = grown.unitHp.slice();
    delete hole[4];
    const broken: unknown[] = [[], [200], [...std, 200], grown.unitHp.map(String), [NaN, ...grown.unitHp.slice(1)], [Infinity, ...grown.unitHp.slice(1)],
      [null, ...grown.unitHp.slice(1)], hole, 'aaaaaaaaaa', 200, null, { length: 10 }];
    for (const bad of broken) expect(sideSetup({ unitHp: bad as number[], unitAtk: bad as number[], trait: bad as number[] })).toEqual(sideSetup());
    expect(sideSetup({ trait: [-1, 4, 2.9, ...std.slice(3).map(() => 0)] }).trait).toEqual([0, 3, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('comes back from a replay as it went; missing is standard, anything wrong is refused', () => {
    const c = makeConfig({ seed: 7, blue: grown, red: { raze: 105 } });
    expect(parseConfig(JSON.parse(JSON.stringify(c)))).toEqual(c);
    const put = (o: Record<string, unknown>) => parseConfig({ ...c, blue: { ...sideSetup(), ...o } });
    expect(put({})!.blue).toEqual(sideSetup());
    for (const k of ['unitHp', 'unitAtk']) {
      const hole = std.slice();
      delete hole[2];
      const bad: unknown[] = [null, 100, '100', {}, [], std.slice(1), [...std, 100], [99, ...std.slice(1)], [401, ...std.slice(1)],
        [100.5, ...std.slice(1)], ['100', ...std.slice(1)], [NaN, ...std.slice(1)], [null, ...std.slice(1)], hole];
      for (const v of bad) expect(put({ [k]: v }), `${k} ${JSON.stringify(v)}`).toBeNull();
    }
    const none = std.map(() => 0);
    expect(put({ trait: [3, 1, ...none.slice(2)] })!.blue.trait).toEqual([3, 1, ...none.slice(2)]);
    for (const v of [null, 3, [], none.slice(1), [...none, 0], [4, ...none.slice(1)], [-1, ...none.slice(1)], [1.5, ...none.slice(1)], ['1', ...none.slice(1)]]) {
      expect(put({ trait: v }), `trait ${JSON.stringify(v)}`).toBeNull();
    }
    const range = { tower: [100, 400], guard: [100, 400], raze: [100, 200], relic: [0, 999], relicLv: [0, 100], lead: [0, 20] };
    for (const [k, [lo, hi]] of Object.entries(range)) {
      expect(put({ [k]: hi })!.blue).toEqual({ ...sideSetup(), [k]: hi });
      for (const v of [lo! - 1, hi! + 1, lo! + 0.5, NaN, null, '100', [100]]) expect(put({ [k]: v }), `${k} ${String(v)}`).toBeNull();
    }
  });

  it('never gets into an online match', () => {
    expect(onlineConfig(9)).toEqual(makeConfig({ seed: 9 }));
    expect(hasLoadout(onlineConfig(9))).toBe(false);
  });
});
