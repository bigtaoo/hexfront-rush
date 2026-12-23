import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { freshSave } from '../../save';
import { grownSave, metaRig } from '../../../test/metaRig';
import { LoadoutDraft } from './loadoutDraft';
import type { MetaMode } from './metaMode';
import type { SystemMakers } from './metaRegistry';
import { Power } from './power';

const MODES: readonly MetaMode[] = ['stage', 'quick', 'arena', 'exped', 'elite'];
const PLAIN: readonly MetaMode[] = ['tutorial', 'daily', 'online'];
/** Every system adding all it can. */
const greedy: SystemMakers = {
  units: () => ({ id: 'units', contribute: (_, d) => void d.all(84).unit(2, 12) }),
  city: () => ({ id: 'city', contribute: (_, d) => void d.more('castle', 90).more('income', 12).gold(50).towers(2).barracks(1) }),
  relics: () => ({ id: 'relics', contribute: (_, d) => void d.relic(3, 4) }),
};
const all = (v: number): number[] => UNIT_KEYS.map(() => v);

describe('the loadout', () => {
  it('with every system still empty is the standard side, in every mode', () => {
    const r = metaRig({ save: grownSave() });
    for (const m of [...MODES, ...PLAIN]) expect(r.hub.loadout.compile(r.save, m)).toEqual({});
    expect(r.hub.power()).toBe(Power.STANDARD);
  });

  it('puts together what the systems add', () => {
    const r = metaRig({ makers: greedy });
    for (const m of MODES) {
      expect(r.hub.loadout.compile(r.save, m)).toEqual({
        unitHp: all(184).map((v, i) => (i === 2 ? 196 : v)), unitAtk: all(184).map((v, i) => (i === 2 ? 196 : v)),
        castle: 190, income: 112, gold: 110, towers: 2, barracks: 1, lead: 10, relic: 3, relicLv: 4,
      });
    }
  });

  it('is empty in the tutorial, the daily challenge and online, whatever the save holds', () => {
    const r = metaRig({ makers: greedy });
    for (const save of [freshSave(), grownSave()]) for (const m of PLAIN) expect(r.hub.loadout.compile(save, m)).toEqual({});
  });

  it('is empty with the meta game off', () => {
    const r = metaRig({ makers: greedy, level: 0 });
    for (const m of [...MODES, ...PLAIN]) expect(r.hub.loadout.compile(r.save, m)).toEqual({});
  });

  it('asks only the systems that are open to this save', () => {
    const r = metaRig({ makers: greedy });
    expect(r.hub.loadout.compile(freshSave(), 'stage')).toEqual({});
    const early = freshSave();
    early.tutorialDone = true;
    expect(Object.keys(r.hub.loadout.compile(early, 'stage'))).toEqual(['unitHp', 'unitAtk']);
    // a phase before the relics
    expect(metaRig({ makers: greedy, level: 3 }).hub.loadout.compile(grownSave(), 'stage').relic).toBeUndefined();
  });

  it('of a copy of the save: what an upgrade would bring', () => {
    const r = metaRig({ makers: { units: () => ({ id: 'units', contribute: (s, d) => s.meta.unitLv.forEach((lv, i) => d.unit(i, 6 * (lv - 1))) }) } });
    const next = structuredClone(r.save);
    next.meta.unitLv[0] = 2;
    expect(r.hub.power(next)).toBeGreaterThan(r.hub.power());
    expect(r.save.meta.unitLv[0]).toBe(1);
  });
});

describe('the draft', () => {
  it('adds percentages up, in any order, and never multiplies', () => {
    const a = new LoadoutDraft().unit(1, 84).unit(1, 12).all(10).more('tower', 87);
    const b = new LoadoutDraft().more('tower', 87).all(10).unit(1, 96);
    expect(a.side()).toEqual(b.side());
    expect(a.side().unitHp![1]).toBe(206);
  });

  it('keeps to the channel\'s bounds and to whole numbers', () => {
    const s = new LoadoutDraft().all(9999, 0.4).more('raze', 500).more('castle', 5000).more('income', -500).gold(1e9).towers(9).barracks(7).side();
    expect(s).toEqual({ unitHp: all(400), raze: 200, castle: 1000, income: 10, gold: 5000, towers: 3, barracks: 3, lead: 10 });
    expect(new LoadoutDraft().all(-50).more('guard', -10).towers(-2).gold(-999).side()).toEqual({ gold: 0 });
  });

  it('lets a side lead by the tiles its gifts bring: some for gold, more for a barracks, none for towers', () => {
    const lead = (d: LoadoutDraft): number | undefined => d.side().lead;
    expect([1, 15, 30, 50, 500].map((n) => lead(new LoadoutDraft().gold(n)))).toEqual([1, 3, 5, 8, 8]);
    expect(lead(new LoadoutDraft().gold(50).barracks(0))).toBe(10);
    expect(lead(new LoadoutDraft().towers(2))).toBeUndefined();
  });

  it('a troop there is none of is nobody', () => {
    expect(new LoadoutDraft().unit(99, 50).unit(-1, 50).side()).toEqual({});
  });
});
