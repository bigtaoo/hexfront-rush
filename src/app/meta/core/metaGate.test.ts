import { describe, expect, it } from 'vitest';
import { freshSave } from '../../save';
import { grownSave } from '../../../test/metaRig';
import { xpAt } from './economy/commander';
import { META_LEVEL, META_LEVEL_MAX, MetaGate } from './metaGate';
import { SYSTEM_IDS, SYSTEM_LEVEL } from './systems';

const gate = (level?: number) => new MetaGate(freshSave, level);

describe('what of the meta game is there', () => {
  it('the first three phases, as released, and no system of a later one', () => {
    expect(META_LEVEL).toBe(3);
    expect(gate().on).toBe(true);
    for (const id of SYSTEM_IDS) expect(gate().built(id)).toBe(SYSTEM_LEVEL[id] <= 3);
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
    s.meta.xp = xpAt(5);
    expect(g.open('tasks', s)).toBe(true);
    expect(g.open('exped', s)).toBe(false);
    // the shop is not in this build however far the player is
    expect(g.open('shop', s)).toBe(false);
  });
});
