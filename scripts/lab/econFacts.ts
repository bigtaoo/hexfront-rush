// What the economy's simulation takes from the matches themselves, in one place: which troops a
// match fields, how a power edge becomes a win, how hard the campaign's stages are. Measured
// numbers say where from; the rest is an assumption and says so (docs/meta/econ.md).

import { STAGES_PER_CHAPTER } from '../../src/app/campaign';
import { topPower } from '../../src/app/meta/commander/topRival';
import { STAGE_POWER } from '../../src/app/meta/core/economy/commander';

/** The chance a side fields a kind of this rarity at least once in a match (its cards may drop).
 *  Measured: econMeasure.ts, engine 43, 126 AI-vs-AI matches on the campaign's maps. */
export const FIELDED: readonly number[] = [0.99, 0.89, 0.72, 0.29];
/** Of the matches won, how many earn the events' star and the par's (the same matches: 42% and 77%).
 *  A player goes out of the way for them once they replay a stage for the star that is missing. */
export const STAR_EVENTS = 0.42, STAR_PAR = 0.77, STAR_CHASED = 0.75;

/** How a power edge becomes a win: 1 / (1 + e^(-STEEP x ln(mine / theirs))). Measured by `calib`
 *  (docs/meta/calib.md 4.3): +5% wins 5 points more, +20% 23, inside META-PLAN.md 7.3's 8 and 25.
 *  ECON_STEEP overrides it. */
export const STEEP = Number(process.env.ECON_STEEP) || STAGE_POWER.steep;
/** UNSOLD=1: a host without payments, where the season's skin is on the pass's free side (D695). Only
 *  the free players' rows mean anything then. */
export const UNSOLD = process.env.UNSOLD === '1';
export const winChance = (mine: number, theirs: number, steep: number = STEEP): number => 1 / (1 + (theirs / mine) ** steep);

/** The power a stage's rival is worth, read back from the stand-in's win rate on it (npm run
 *  campaign): the target curve on Normal, about 18 points under it on Hard (15 to 23, D333). */
export function stagePower(id: number, hard: boolean, standard = 1000): number {
  const c = Math.floor(id / STAGES_PER_CHAPTER), s = id % STAGES_PER_CHAPTER;
  const { chapter, step, boss, hard: less, least } = STAGE_POWER;
  const pct = chapter[c]! - (s === STAGES_PER_CHAPTER - 1 ? boss : Math.round(s * step)) - (hard ? less : 0);
  const p = Math.max(least, pct) / 100;
  return Math.round(standard * (1 / p - 1) ** (1 / STEEP));
}

/** The quick match's four difficulties as power (income 85 / standard / +10% / +25% and a common
 *  barracks), from the levers' table: about 80%, 50%, 40% and 25% for a standard side. The last is
 *  the game's own count, where the rival starts to keep up. */
export const QUICK_POWER: readonly number[] = [800, 1000, 1070, topPower()];
/** The rival at difficulty `d`: the last one keeps up with a player stronger than it (META-PLAN 6.5). */
export const quickPower = (d: number, mine: number): number => (d === QUICK_POWER.length - 1 ? Math.max(QUICK_POWER[d]!, mine) : QUICK_POWER[d]!);
