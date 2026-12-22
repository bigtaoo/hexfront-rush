import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../../sim/types';
import { TroopTally } from './TroopTally';

const ME = 1, FOE = 2;
const told = (...ticks: SimEvent[][]) => {
  const t = new TroopTally();
  for (const e of ticks) t.step(e, ME);
  return Object.fromEntries(t.lines().map(({ unit, ...l }) => [unit, l]));
};
const none = { out: 0, downs: 0, wreck: 0, razed: 0, heal: 0 };

describe('whose blow it was', () => {
  it('is told by the event that ends it', () => {
    expect(told([
      { type: 'spawn', team: ME, unit: 'militia' }, { type: 'spawn', team: FOE, unit: 'ogre' },
      { type: 'dmg', team: FOE, amount: 12 }, { type: 'melee', team: ME, unit: 'militia' },
      { type: 'unitDown', team: FOE }, { type: 'melee', team: ME, unit: 'ogre' },
      { type: 'dmg', team: FOE, amount: 30 }, { type: 'bldDown', team: FOE }, { type: 'hit', team: ME, kind: 'arrow' },
    ])).toEqual({ 0: { ...none, out: 1, wreck: 12 }, 3: { ...none, wreck: 30, razed: 1 }, 5: { ...none, downs: 1 } });
  });

  it('is nobody\'s for the rival, the guard and the tower, and is not left to the next', () => {
    expect(told([
      { type: 'unitDown', team: ME }, { type: 'melee', team: FOE, unit: 'militia' },
      { type: 'unitDown', team: FOE }, { type: 'hit', team: ME, kind: 'bolt' },
      { type: 'unitDown', team: FOE }, { type: 'hit', team: ME, kind: 'tower' },
      { type: 'melee', team: ME, unit: 'shield' }, { type: 'unitDown', team: FOE },
    ], [{ type: 'melee', team: ME, unit: 'shield' }])).toEqual({});
  });

  it('counts what the healer gave back', () => {
    expect(told([{ type: 'heal', team: ME, amount: 6 }, { type: 'heal', team: FOE, amount: 9 }])).toEqual({ 4: { ...none, heal: 6 } });
  });

  it('starts at nothing again', () => {
    const t = new TroopTally();
    t.step([{ type: 'spawn', team: ME, unit: 'drake' }], ME);
    t.reset();
    expect(t.lines()).toEqual([]);
  });
});
