// One won stage with every system of the first phase real: the match pay, the day's first win and the
// stage's one-time reward each come once, under their own names, whoever's listener runs first.

import { describe, expect, it } from 'vitest';
import { metaRig } from '../../test/metaRig';
import { GOAL_WIN } from '../campaign';
import { freshSave } from '../save';
import type { MatchDone } from './core/metaBus';

function rig() {
  const save = freshSave();
  save.tutorialDone = true;
  Object.assign(save.meta, { salt: 7, welcomed: true });
  const r = metaRig({ level: 1, save });
  r.hub.start();
  return Object.assign(r, { grants: r.hear('grant') });
}
const won: MatchDone = { kind: { kind: 'stage', id: 1 }, mode: 'stage', won: true, secs: 200, goals: GOAL_WIN, flips: 0, units: { militia: 3 }, builds: {}, events: {} };

describe('a won stage pays', () => {
  it('each kind of reward once, and only the match pay when played again', () => {
    const r = rig();
    r.hub.bus.emit('match', won);
    const first = r.grants.map((g) => g.from);
    expect([...first].sort()).toEqual(['campaign', 'first_win', 'match']);
    // the results are left with no card turned: the next match first settles the card that one owed
    r.grants.length = 0;
    r.hub.bus.emit('match', won);
    expect(r.grants.map((g) => g.from)).toEqual(['flip', 'match']);
  });

  it('exactly what the grants say', () => {
    const r = rig();
    r.hub.bus.emit('match', won);
    const crowns = r.grants.flatMap((g) => g.items).filter((x) => x.k === 'crowns').reduce((a, x) => a + x.n, 0);
    expect(crowns).toBeGreaterThan(0);
    expect(r.save.meta.crowns).toBe(crowns);
  });
});
