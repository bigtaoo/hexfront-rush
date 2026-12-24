// The rules of the climb (META-PLAN.md 6.1), over the save's arena record and nothing else: points
// for a match, the promotion match at the top of a big tier, what is lost and what never is, and the
// season's step back. No wallet, no clock, no events: arena.ts does those around it, in one write.

import type { Save } from '../../save';
import { ARENA_ECONOMY } from '../core/economy/arena';
import { KING, nextBig, SMALL_TIERS, tierOf } from '../core/tierTable';

export type ArenaRecord = Save['meta']['arena'];

/** What one match did to the climb: what the results show and what the bus is told. */
export interface Climb {
  won: boolean;
  /** The match was the promotion match. */
  promo: boolean;
  /** Before and after. */
  from: { rank: number; pts: number };
  to: { rank: number; pts: number };
  /** What the climb moved by, the streak's included: what went over a promotion match's door is not in
   *  it. 0 for a promotion match won. */
  points: number;
  /** Of `points`, the streak's: the first to go where not all of them had room. */
  more: number;
  /** Wins in a row, this one counted; 0 after a loss. */
  streak: number;
  /** The promotion match is due from now on. */
  due: boolean;
  /** The first time this season at this small tier. */
  fresh: boolean;
}

export const bigOf = (rank: number): number => Math.floor(tierOf(rank).rank / SMALL_TIERS);
/** The points that fill the small tier `rank`. */
export const roomOf = (rank: number): number => ARENA_ECONOMY.tier[bigOf(rank)]!;
/** What a win that makes it `streak` in a row gives on top. */
export const streakMore = (streak: number): number => ARENA_ECONOMY.streak.filter((s) => streak >= s.from).at(-1)?.more ?? 0;

/** One number that grows all the way up, for the leaderboard: everything climbed through and the
 *  points on top, as many as the small tier has room for: no match gives more, only an edited save
 *  has them (D661). The king's have no end. */
export function ratingOf(a: Pick<ArenaRecord, 'rank' | 'pts'>): number {
  let sum = a.rank < KING ? Math.min(a.pts, roomOf(a.rank)) : a.pts;
  for (let r = 0; r < a.rank; r++) sum += roomOf(r);
  return sum;
}

export class Ladder {
  /** The rank whose rivals the next match is played against: a promotion match's come from above. */
  static facing(a: ArenaRecord): number {
    return a.promo ? nextBig(a.rank).rank : a.rank;
  }

  /** Counts one match into `a`. */
  static count(a: ArenaRecord, won: boolean): Climb {
    const { promo } = a, from = { rank: a.rank, pts: a.pts }, big = bigOf(a.rank), peak = a.peak;
    if (won) a.wins++;
    else a.losses++;
    a.streak = won ? a.streak + 1 : 0;
    a.bestStreak = Math.max(a.bestStreak, a.streak);
    let points = 0, more = 0;
    if (promo) {
      a.promo = false;
      if (won) Ladder.climb(a, nextBig(a.rank).rank);
      else {
        a.pts = Math.floor((roomOf(a.rank) * ARENA_ECONOMY.promoKeep) / 100);
        points = a.pts - from.pts;
      }
    } else {
      const base = won ? ARENA_ECONOMY.win[big]! : -ARENA_ECONOMY.lose[big]!, on = won ? streakMore(a.streak) : 0;
      points = Ladder.add(a, base + on);
      more = on && Math.max(0, points - base);
    }
    return { won, promo, from, to: { rank: a.rank, pts: a.pts }, points, more, streak: a.streak, due: a.promo && !promo, fresh: a.rank > peak };
  }

  /** The season turned: a big tier back, the points gone, a promotion match not played with them. */
  static season(a: ArenaRecord): void {
    a.rank = Math.max(0, a.rank - SMALL_TIERS);
    a.pts = 0;
    a.promo = false;
    a.peak = a.rank;
  }

  /** Adds `points` and says how many it came to. What a small tier has no room for goes into the next
   *  one (D549); at the promotion match's door they stop at full, and below a big tier's floor at none. */
  private static add(a: ArenaRecord, points: number): number {
    const had = a.pts;
    a.pts += points;
    if (a.pts < 0) {
      // a big tier is never lost; within it a small one can be
      if (a.rank % SMALL_TIERS > 0 && a.rank < KING) {
        a.rank--;
        a.pts += roomOf(a.rank);
        return points;
      }
      a.pts = 0;
      return had ? -had : 0;
    }
    while (a.rank < KING && a.pts >= roomOf(a.rank)) {
      const over = a.pts - roomOf(a.rank);
      if (a.rank % SMALL_TIERS === SMALL_TIERS - 1) {
        a.pts = roomOf(a.rank);
        a.promo = true;
        return points - over;
      }
      Ladder.climb(a, a.rank + 1, over);
    }
    return points;
  }

  private static climb(a: ArenaRecord, rank: number, pts = 0): void {
    a.rank = rank;
    a.pts = pts;
    a.peak = Math.max(a.peak, rank);
    a.best = Math.max(a.best, rank);
  }
}
