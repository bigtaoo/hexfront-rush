import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../sim/types';
import { featEvents, freshFeats } from './feats';

const heal = (team: number, amount: number): SimEvent => ({ type: 'heal', team, amount });
const down = (team: number, x: number, y: number): SimEvent => ({ type: 'bldDown', team, x, y, kind: 'mine' });
const hit = (team: number, x: number, y: number, unit: SimEvent['unit']): SimEvent => ({ type: 'melee', team, x, y, kind: 'mine', unit });

describe('featEvents (D304)', () => {
  it("adds up the player's healing only", () => {
    const f = freshFeats();
    featEvents([heal(0, 30), heal(1, 99), heal(0, 12)], 0, f);
    featEvents([heal(0, 8)], 0, f);
    expect(f).toEqual({ healed: 50, razed: 0 });
  });

  it("counts an enemy building whose last blow was the player's ram, once", () => {
    const f = freshFeats();
    // the ram's blow knocks the mine down: bldDown, then the melee, at the same spot
    featEvents([down(1, 4, 5), hit(0, 4, 5, 'breaker')], 0, f);
    // a militia's last blow is no ram's; a ram hitting a building still standing is none either
    featEvents([down(1, 6, 6), hit(0, 6, 6, 'militia'), hit(0, 2, 2, 'breaker')], 0, f);
    // the player's own building knocked down by an enemy ram does not count for the player
    featEvents([down(0, 1, 1), hit(1, 1, 1, 'breaker')], 0, f);
    // two rams on one building that fell: one building
    featEvents([down(1, 3, 3), hit(0, 3, 3, 'breaker'), hit(0, 3, 3, 'breaker')], 0, f);
    expect(f.razed).toBe(2);
    // the other side's count, from the same events
    const g = freshFeats();
    featEvents([down(0, 1, 1), hit(1, 1, 1, 'breaker')], 1, g);
    expect(g.razed).toBe(1);
  });
});
