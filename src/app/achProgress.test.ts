import { describe, expect, it } from 'vitest';
import { achProgress } from './achProgress';
import { ACHIEVEMENTS, STREAK_DAYS } from './achievements';
import { GOAL_ALL, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER } from './campaign';

const none = { stages: [], hard: [], streak: 0 };

describe('achievement progress', () => {
  it('counts only the achievements earned over many matches', () => {
    const counted = ACHIEVEMENTS.filter((k) => achProgress(k, none) !== null);
    expect(counted).toEqual(['chapter', 'streak', 'campaign', 'hardChapter']);
  });

  it('starts at nothing', () => {
    expect(achProgress('chapter', none)).toEqual({ have: 0, need: STAGES_PER_CHAPTER * 3 });
    expect(achProgress('campaign', none)).toEqual({ have: 0, need: STAGE_COUNT });
    expect(achProgress('hardChapter', none)).toEqual({ have: 0, need: STAGES_PER_CHAPTER });
    expect(achProgress('streak', none)).toEqual({ have: 0, need: STREAK_DAYS });
  });

  it('reads the best chapter, not the sum of them', () => {
    // two stages full in chapter 1, one won bare in chapter 2
    const stages = [GOAL_ALL, GOAL_ALL];
    stages[STAGES_PER_CHAPTER] = GOAL_WIN;
    expect(achProgress('chapter', { ...none, stages })!.have).toBe(6);
    expect(achProgress('campaign', { ...none, stages })!.have).toBe(3);
    const hard = [GOAL_WIN, 0, GOAL_WIN];
    hard[STAGES_PER_CHAPTER] = GOAL_WIN;
    expect(achProgress('hardChapter', { ...none, hard })!.have).toBe(2);
  });

  it('never shows more than the goal', () => {
    expect(achProgress('streak', { ...none, streak: 9 })).toEqual({ have: STREAK_DAYS, need: STREAK_DAYS });
  });
});
