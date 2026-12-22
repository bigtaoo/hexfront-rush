// The battle report against the engine itself: two computer sides play, and what the report says is
// checked against every blow's own events.

import { describe, expect, it } from 'vitest';
import { Engine } from '../../../sim/engine';
import { PHASE_END, TEAM_BLUE, TEAM_RED, UNIT_KEYS } from '../../../sim/rules';
import type { SimEvent } from '../../../sim/types';
import { TroopTally, type TroopLine } from './TroopTally';

const TICKS = 6000;

describe('the battle report of a real match', () => {
  const eng = new Engine({ seed: 11, aiBlue: true, aiRed: true });
  const blue = new TroopTally(), red = new TroopTally();
  const seen: SimEvent[] = [];
  for (let i = 0; i < TICKS && eng.phase !== PHASE_END; i++) {
    eng.step([]);
    blue.step(eng.events, TEAM_BLUE);
    red.step(eng.events, TEAM_RED);
    for (const e of eng.events) seen.push({ ...e });
  }
  const both = [...blue.lines(), ...red.lines()];
  const sum = (f: keyof TroopLine): number => both.reduce((a, l) => a + l[f], 0);
  const count = (type: string): number => seen.filter((e) => e.type === type).length;

  it('knows every troop that went out', () => {
    expect(count('spawn')).toBeGreaterThan(20);
    expect(sum('out')).toBe(count('spawn'));
    for (const l of both) expect(UNIT_KEYS[l.unit]).toBeDefined();
  });

  it('gives a troop no more than the match had, and leaves only the guard\'s and the towers\' share', () => {
    const fell = count('unitDown'), hurt = seen.reduce((a, e) => a + (e.type === 'dmg' ? (e.amount ?? 0) : 0), 0);
    expect(fell).toBeGreaterThan(10);
    expect(sum('downs')).toBeLessThanOrEqual(fell);
    expect(sum('downs')).toBeGreaterThan(fell * 0.4);
    // each line is rounded on its own
    expect(sum('wreck')).toBeLessThanOrEqual(hurt + both.length);
    expect(sum('razed')).toBeLessThanOrEqual(count('bldDown'));
  });
});
