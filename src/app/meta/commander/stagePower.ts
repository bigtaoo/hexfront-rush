import { STAGES_PER_CHAPTER } from '../../campaign';
import { STAGE_POWER as P } from '../core/economy/commander';
import { POWER } from '../core/economy/power';

/** The power a campaign stage is recommended at: the one at which it is an even match for the
 *  stand-in player, in tens. It is a signpost and locks nothing: the stages, their stars and their
 *  times are set for the standard side, and a player who plays better than the stand-in wins below it. */
export function stagePower(id: number, hard: boolean): number {
  const c = Math.floor(id / STAGES_PER_CHAPTER), s = id % STAGES_PER_CHAPTER;
  const percent = P.chapter[c]! - (s === STAGES_PER_CHAPTER - 1 ? P.boss : Math.round(s * P.step)) - (hard ? P.hard : 0);
  const wins = Math.max(P.least, percent) / 100;
  return Math.round((POWER.STANDARD * (1 / wins - 1) ** (1 / P.steep)) / 10) * 10;
}
