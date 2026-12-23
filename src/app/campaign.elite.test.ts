// The third difficulty's stages, and that the first two are what they were before it came.

import { describe, expect, it } from 'vitest';
import {
  ELITE, GOAL_ALL, GOAL_EVENTS, GOAL_PAR, GOAL_WIN, STAGE_COUNT, eliteOpen, eliteStage, goalsMet, hardOpen, hardStage, stageAt, stageConfig, stageOpen,
} from './campaign';
import { bestOf, goalsOf, hasBrief, nextOpen, recordGoals, stageOf, timesOf, type MatchKind } from './campaignUi';
import { isBoss } from './rival';
import { freshSave } from './save';

const ids = Array.from({ length: STAGE_COUNT }, (_, id) => id);
const elite = (id: number): MatchKind => ({ kind: 'elite', id });
const hard = (id: number) => hardStage(stageAt(id));
/** FNV-1a over the text of `x`. */
function digest(x: unknown): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(x)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16);
}

describe('Normal and Hard', () => {
  // taken from campaign.ts as it was before the elite stages (0.7.4): a change here changes what
  // players of the first two difficulties meet
  it('have the matches, the par times and the goals of 0.7.4', () => {
    const of = (st: typeof stageAt) => digest(ids.map((id) => [st(id), stageConfig(st(id))]));
    const goals = ids.map((id) => [stageAt(id), hard(id)].map((st) =>
      [0, st.par, st.par + 1].map((secs) => [3, 4].map((taken) => [true, false].map((won) => goalsMet(won, taken, 8, secs, st.par))))));
    const open = [[], [1], [1, 1], ids.map(() => 1), ids.map(() => 7)].map((s) => ids.map((id) => [stageOpen(s, id), hardOpen(s, [], id), hardOpen(s, s, id)]));
    expect([of(stageAt), of(hard), digest(goals), digest(open)]).toEqual(['312a9a34', '49c72e00', '6321b505', '510e8970']);
  });

  it('write what they wrote, and nothing of the elite stages', () => {
    const s = freshSave(), was = JSON.stringify(s.meta);
    recordGoals({ kind: 'stage', id: 0 }, s, true, 8, 8, 1);
    recordGoals({ kind: 'stage', id: 0, hard: true }, s, true, 0, 8, 9999);
    expect([goalsOf(s, false)[0], goalsOf(s, true)[0], JSON.stringify(s.meta)]).toEqual([GOAL_ALL, GOAL_WIN, was]);
  });
});

describe('the elite stages', () => {
  it('are the same 42 on the same maps, with a rival who plays as well as it can', () => {
    expect(ELITE).toHaveLength(STAGE_COUNT);
    for (const id of ids) {
      const e = eliteStage(id), st = stageAt(id);
      expect([e.seed, e.siege, e.limit, e.you, e.rival.style, e.rival.gold, e.rival.barracks, e.rival.towers]).toEqual(
        [st.seed, st.siege, st.limit, st.you, st.rival.style, st.rival.gold, st.rival.barracks, st.rival.towers]);
      expect([e.rival.skill, e.rival.income]).toEqual([3, undefined]);
      expect(e.rival.castle ?? 100).toBeGreaterThanOrEqual(100);
      expect(e.par).toBe(ELITE[id]!.par);
    }
  });

  it('open one by one, each with the same stage won on Hard', () => {
    expect(ids.some((id) => eliteOpen([], id))).toBe(false);
    expect(ids.filter((id) => eliteOpen([1, 0, GOAL_ALL, GOAL_EVENTS | GOAL_PAR], id))).toEqual([0, 2]);
  });

  it('are matches with a brief, goals and best times of their own', () => {
    expect(hasBrief(elite(3))).toBe(true);
    expect(stageOf(elite(3))).toEqual(eliteStage(3));
    const s = freshSave();
    expect(timesOf(s, elite(3))).toBe(s.meta.elite.best);
    expect(timesOf(s, { kind: 'stage', id: 3, hard: true })).toBe(bestOf(s, true));
    expect(timesOf(s, { kind: 'daily', day: 1 })).toBeNull();
    expect(ids.filter((id) => isBoss(elite(id)))).toEqual(ids.filter((id) => isBoss({ kind: 'stage', id, hard: false })));
  });

  it('keep their stars apart from the first two difficulties', () => {
    const s = freshSave();
    expect(recordGoals(elite(2), s, true, 0, 8, 1)).toEqual({ now: GOAL_WIN | GOAL_PAR, before: 0 });
    recordGoals(elite(2), s, true, 8, 8, 9999);
    recordGoals(elite(1), s, false, 8, 8, 1);
    expect(s.meta.elite.goals.map((g) => g ?? 0)).toEqual([0, 0, GOAL_ALL]);
    expect({ ...s, meta: 0 }).toEqual({ ...freshSave(), meta: 0 });
  });

  it('go on to the next stage only where that one is won on Hard', () => {
    const s = freshSave();
    s.hard = [1, 1, 0, 1];
    expect([0, 1, 2, 3].map((id) => nextOpen(elite(id), s))).toEqual([true, false, true, false]);
    s.hard = ids.map(() => 1);
    expect(nextOpen(elite(STAGE_COUNT - 1), s)).toBe(false);
  });
});
