import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { Prng } from '../../../sim/prng';
import { META_STATE, UNITS_N } from './metaState';

const JUNK: readonly unknown[] = [null, true, 'x', '', -1, 1.5, 1e300, 7, 40000, [], [1, 'a', null, {}], {}, { day: 'x', 7: -2 }, [[[]]]];

const KEYS = Object.keys(META_STATE.fresh());

/** Any value a broken or foreign save might hold, down to a few levels. */
function junk(r: Prng, deep = 0): unknown {
  if (deep > 3 || r.chance(1, 2)) return JUNK[r.int(JUNK.length)];
  if (r.chance(1, 3)) return Array.from({ length: r.int(60) }, () => junk(r, deep + 1));
  return Object.fromEntries(KEYS.filter(() => r.chance(1, 2)).map((k) => [k, junk(r, deep + 1)]));
}

describe('the meta game\'s save', () => {
  it('a fresh one is valid, survives JSON and starts at nothing', () => {
    const f = META_STATE.fresh();
    expect(META_STATE.clean(f)).toEqual(f);
    expect(META_STATE.clean(JSON.parse(JSON.stringify(f)))).toEqual(f);
    expect(UNITS_N).toBe(UNIT_KEYS.length);
    expect(f.unitLv).toEqual(UNIT_KEYS.map(() => 1));
    expect(f.build).toEqual([1, 1, 1, 1]);
    expect([f.crowns, f.gems, f.xp, f.salt, f.exped.castle, f.arena.owed]).toEqual([0, 0, 0, 0, 100, -1]);
  });

  it('two fresh ones share nothing', () => {
    const a = META_STATE.fresh(), b = META_STATE.fresh();
    a.unitLv[0] = 9;
    a.arena.pts = 4;
    a.frames.push(3);
    expect(b).toEqual(META_STATE.fresh());
  });

  it('garbage never throws, cleans to the same twice, and a clean one stays as it is', () => {
    const r = new Prng(42);
    for (let i = 0; i < 400; i++) {
      const one = META_STATE.clean(junk(r));
      expect(META_STATE.clean(JSON.parse(JSON.stringify(one)))).toEqual(one);
      expect(Object.keys(one)).toEqual(KEYS);
    }
    // 8 s on its own; over the usual limit on a machine that is busy
  }, 120_000);

  it('one bad field costs that field and no other', () => {
    const s = META_STATE.fresh();
    s.crowns = 500;
    s.unitLv[3] = 8;
    const got = META_STATE.clean({ ...s, gems: 'many', arena: 'x', unitLv: s.unitLv.map((v, i) => (i === 1 ? 'x' : v)) });
    expect(got).toEqual(s);
  });

  it('a full bag is still a small save', () => {
    const s = META_STATE.fresh();
    s.gear.items = Array.from({ length: 200 }, (_, i) => ({ uid: i, id: 30, lv: 20, seed: 1e9, rolls: 12, aff: [1, 2, 3, 4], lock: true }));
    expect(JSON.stringify(META_STATE.fresh()).length).toBeLessThan(3000);
    expect(JSON.stringify(s).length).toBeLessThan(25000);
  });
});
