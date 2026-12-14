import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { MILESTONE_FLIP, MILESTONE_WIN, Milestones } from './milestones';
import { freshSave, type Save } from './save';

function setup(save: Save) {
  const sent: [string, TrackData][] = [];
  let saved = 0;
  const m = new Milestones(save, () => void saved++, (n, d) => void sent.push([n, d]));
  return { m, sent, saved: () => saved };
}

describe('Milestones', () => {
  it("sends a new player's first flip and first win once, and keeps them in the save", () => {
    const save = { ...freshSave(), sessions: 2 };
    const { m, sent, saved } = setup(save);
    m.flip({ world: 'tutorial', match_sec: 4 });
    m.flip({ world: 'tutorial', match_sec: 8 });
    save.wins = 1;
    m.win({ world: 'campaign' });
    m.win({ world: 'campaign' });
    expect(sent).toEqual([
      ['first_flip', { world: 'tutorial', match_sec: 4, session: 2 }],
      ['first_win', { world: 'campaign', session: 2, matches: 1 }],
    ]);
    expect(save.hints & (MILESTONE_FLIP | MILESTONE_WIN)).toBe(MILESTONE_FLIP | MILESTONE_WIN);
    expect(saved()).toBe(2);
    // the next page's life reads them from the save: nothing again
    const again = setup(save);
    again.m.flip({});
    again.m.win({});
    expect(again.sent).toEqual([]);
  });

  it('says the matches it took to the first win (a tie counts as one)', () => {
    const save = { ...freshSave(), losses: 3, draws: 1 };
    const { m, sent } = setup(save);
    m.win({});
    expect(sent).toEqual([['first_win', { session: 0, matches: 4 }]]);
  });

  it('marks, without sending, the firsts of a player who had them before the count', () => {
    const save = { ...freshSave(), wins: 5, losses: 2 };
    const { m, sent } = setup(save);
    m.flip({});
    m.win({});
    expect(sent).toEqual([]);
    expect(save.hints & (MILESTONE_FLIP | MILESTONE_WIN)).toBe(MILESTONE_FLIP | MILESTONE_WIN);
  });

  it('keeps clear of the first-time hints and inside what the save keeps', () => {
    for (const b of [2, 4, 8, 16, 32]) expect(b & (MILESTONE_FLIP | MILESTONE_WIN)).toBe(0);
    expect(MILESTONE_WIN | MILESTONE_FLIP).toBeLessThanOrEqual(0x3fffffff);
  });
});
