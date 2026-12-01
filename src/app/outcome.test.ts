// An even split at the time limit is a win for both sides (outcome.ts, D150); a match that has not
// ended is not a win for anybody.

import { describe, expect, it } from 'vitest';
import { TEAM_BLUE, TEAM_NONE, TEAM_RED } from '../sim/rules';
import { wonMatch } from './outcome';

describe('who is credited with the win', () => {
  it('the winner, and both sides on an even split', () => {
    expect(wonMatch(TEAM_BLUE, TEAM_BLUE)).toBe(true);
    expect(wonMatch(TEAM_BLUE, TEAM_RED)).toBe(false);
    expect(wonMatch(TEAM_NONE, TEAM_BLUE)).toBe(true);
    expect(wonMatch(TEAM_NONE, TEAM_RED)).toBe(true);
    expect(wonMatch(undefined, TEAM_BLUE)).toBe(false);
  });
});
