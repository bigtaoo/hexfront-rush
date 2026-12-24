// What the stars' and the daily board are told of a save (D661). A save can be edited, and a clock put
// on day by day wins a daily for each: the count goes in no higher than it can honestly be, one a
// day since the first match and never more than the matches won. The arena's is RatingBoard's.

import { allStars } from './campaignUi';
import { daysSince } from './playerFacts';
import type { Save } from './save';

export class BoardScores {
  constructor(private readonly save: Save, private readonly now = Date.now()) {}

  get stars(): number {
    return allStars(this.save);
  }

  /** Dailies won. 0: nothing to tell. */
  get daily(): number {
    const { dailyWins, wins } = this.save;
    return Math.min(dailyWins, wins, this.days);
  }

  /** The days there has been a daily to win, today's included; no bound where the first is not known. */
  private get days(): number {
    return this.save.firstDay < 0 ? Infinity : daysSince(this.save, this.now) + 1;
  }
}
