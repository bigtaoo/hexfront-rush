import { describe, expect, it } from 'vitest';
import { freshSave } from '../../save';
import { grownSave } from '../../../test/metaRig';
import { xpAt } from './economy/commander';
import { META_LEVEL, META_LEVEL_MAX, MetaGate } from './metaGate';
import { SYSTEM_IDS, SYSTEM_LEVEL } from './systems';

const gate = (level?: number) => new MetaGate(freshSave, level);

describe('what of the meta game is there', () => {
  it('all five phases, as released', () => {
    expect(META_LEVEL).toBe(5);
    expect(gate().on).toBe(true);
    for (const id of SYSTEM_IDS) expect(gate().built(id)).toBe(SYSTEM_LEVEL[id] <= 5);
  });

  it('nothing at 0: not for anyone', () => {
    expect(gate(0).on).toBe(false);
    for (const s of [freshSave(), grownSave()]) expect(gate(0).opened(s)).toEqual([]);
    for (const id of SYSTEM_IDS) expect(gate(0).built(id)).toBe(false);
  });

  it('phase by phase, everything of the phases before too', () => {
    for (let lv = 1; lv <= META_LEVEL_MAX; lv++) {
      expect(gate(lv).opened(grownSave())).toEqual(SYSTEM_IDS.filter((id) => SYSTEM_LEVEL[id] <= lv));
    }
  });

  it('one by one for a new player', () => {
    const s = freshSave(), g = gate(2);
    expect(g.opened(s)).toEqual(['rewards', 'commander', 'home']);
    s.tutorialDone = true;
    expect(g.open('units', s)).toBe(true);
    expect(g.open('arena', s)).toBe(false);
    s.stages = [1, 1, 1];
    expect(g.open('idle', s)).toBe(true);
    s.stages = [1, 1, 1, 1, 1, 1, 1];
    expect(g.open('arena', s)).toBe(true);
    expect(g.open('tasks', s)).toBe(false);
    g.keep(s); // the page's first look at the save (skins.ts start)
    s.meta.xp = xpAt(6);
    expect([g.open('tasks', s), g.open('pass', s), g.open('exped', s)]).toEqual([true, false, false]);
    // the shop is not in this build however far the player is
    expect(g.open('shop', s)).toBe(false);
  });

  /** The commander's levels, each with what opens there, for a save first looked at on level `from`. */
  const ladder = (from: number) => {
    const s = grownSave(), g = gate(), out: Record<number, string[]> = {};
    let had: string[] = [];
    for (let lv = from; lv <= 20; lv++) {
      s.meta.xp = xpAt(lv);
      g.keep(s);
      const now: string[] = g.opened(s), came = now.filter((id) => !had.includes(id));
      if (came.length && lv > from) out[lv] = came;
      had = now;
    }
    return out;
  };

  it('one thing at a time up the commander\'s levels, with no long wait (D690)', () => {
    expect(ladder(1)).toEqual({
      6: ['tasks'], 7: ['pass'], 8: ['exped'], 9: ['relics'], 10: ['talent'], 11: ['skins'], 12: ['ascend'], 13: ['gear'], 16: ['mounts'],
    });
  });

  // 0.12.4 and before opened the tasks and the pass at 5 and the skins at 10
  it('never shuts what an older save had open', () => {
    for (const [lv, ids] of [[5, ['tasks', 'pass']], [6, ['pass']], [10, ['skins']]] as const) {
      const s = grownSave(), g = gate();
      s.meta.xp = xpAt(lv);
      for (const id of ids) expect(g.open(id, s), `${id} at ${lv}, before the first look`).toBe(true);
      g.keep(s);
      s.meta.xp = xpAt(lv + 1) - 1;
      g.keep(s); // the next page
      for (const id of ids) expect(g.open(id, s), `${id} at ${lv}`).toBe(true);
    }
  });

  it('holds an older save that had not got there to the new levels', () => {
    const s = grownSave(), g = gate();
    s.meta.xp = xpAt(4);
    g.keep(s);
    s.meta.xp = xpAt(5);
    expect([g.open('tasks', s), g.open('pass', s)]).toEqual([false, false]);
  });

  it('writes nothing where the meta game is off', () => {
    const s = freshSave();
    gate(0).keep(s);
    expect(s).toEqual(freshSave());
  });
});
