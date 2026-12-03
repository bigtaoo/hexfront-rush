// How far along a locked achievement is (ui-fix A item 12): the ones earned over many matches show
// it, "3/10" under the medal, so a player sees what is left instead of a grey medal that says
// nothing. One-match feats (a sweep, a blitz, a horde…) have no count to show and get none.

import type { AchKey } from './achievements';
import { STREAK_DAYS } from './achievements';
import { CHAPTERS, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER, chapterStars } from './campaign';

export interface AchProgress { have: number; need: number }

/** What the count is read from: the campaign's goals (Normal and Hard) and the daily streak still
 *  alive (a lapsed one counts 0, as the menu's flame does). */
export interface AchFacts { stages: readonly number[]; hard: readonly number[]; streak: number }

const won = (g: readonly number[], i: number): boolean => ((g[i] ?? 0) & GOAL_WIN) !== 0;

/** The best chapter's count of won stages in a goals list. */
function bestChapterWins(g: readonly number[]): number {
  let best = 0;
  for (let ch = 0; ch < CHAPTERS.length; ch++) {
    let n = 0;
    for (let s = 0; s < STAGES_PER_CHAPTER; s++) if (won(g, ch * STAGES_PER_CHAPTER + s)) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** The progress toward achievement k, or null for a feat done in one match. Never more than need
 *  (the count is capped: a save can hold more than the goal asks). */
export function achProgress(k: AchKey, f: AchFacts): AchProgress | null {
  const p = (have: number, need: number): AchProgress => ({ have: Math.min(have, need), need });
  switch (k) {
    case 'chapter': {
      let best = 0;
      for (let ch = 0; ch < CHAPTERS.length; ch++) best = Math.max(best, chapterStars(f.stages, ch));
      return p(best, STAGES_PER_CHAPTER * 3);
    }
    case 'streak':
      return p(f.streak, STREAK_DAYS);
    case 'campaign': {
      let n = 0;
      for (let i = 0; i < STAGE_COUNT; i++) if (won(f.stages, i)) n++;
      return p(n, STAGE_COUNT);
    }
    case 'hardChapter':
      return p(bestChapterWins(f.hard), STAGES_PER_CHAPTER);
    default:
      return null;
  }
}
