// The arena's leaderboard (META-PLAN.md 6.1, D10), and the one place that reads names off the
// platform's boards. Every score goes in with the season's number in front of the rating: a host that
// reads by the month ranks the month just the same, and on one that only keeps a board for ever a
// later season's worst beats an earlier one's best. One way of writing for both, since a host says
// which of the two it is only by answering, and two ways on one board could not be told apart.
// Where the game cannot read boards itself, `ready` is false and nothing in the arena speaks of one.

import type { ScoreRow } from '../../../platform/types';
import type { MetaHub } from '../core/metaHub';
import { ratingOf } from './Ladder';
import type { RivalNames } from './RivalNames';

/** What the arena asks of the platform (src/platform/types.ts has it as part of Platform). */
export interface ArenaScores {
  /** Whether any board can be read by the game itself. */
  leaderboardReady(): boolean;
  /** The best one counts. */
  submitScore(board: 'arena', score: number): void;
  /** Best first; empty when it cannot be read. */
  topScores(board: 'arena' | 'stars' | 'daily'): Promise<readonly ScoreRow[]>;
  /** The same of this calendar month (UTC, as the seasons are); null where the host cannot say. */
  monthScores(board: 'arena'): Promise<readonly ScoreRow[] | null>;
  /** The name the player has on the boards; null, or no such method, where the host does not say. */
  playerName?(): string | null;
}

export interface BoardRow {
  rank: number;
  name: string;
  points: number;
}

/** Room for a season's points under the season's number. */
const SEASON = 100000;

export class RatingBoard {
  private learned = false;

  constructor(private readonly at: ArenaScores, private readonly hub: MetaHub) {}

  /** There is a board to show. */
  get ready(): boolean {
    return this.at.leaderboardReady();
  }

  /** Tells it the rating. The arena asks for it after every match, once the season has turned if it was
   *  to (arena.ts `after`): the number in front is the clock's season, and the rating has to be its. */
  submit(): void {
    const rating = ratingOf(this.hub.save.meta.arena);
    if (rating > 0) this.at.submitScore('arena', this.from + Math.min(rating, SEASON - 1));
  }

  /** This season's rows, best first; null: the board could not be read. */
  async rows(): Promise<BoardRow[] | null> {
    if (!this.ready) return null;
    try {
      const month = await this.at.monthScores('arena'), all = month ?? (await this.at.topScores('arena')), { from } = this;
      this.names.learn(all.map((r) => r.name));
      return all.filter((r) => month || r.score >= from).map((r) => ({ rank: r.rank, name: r.name, points: r.score % SEASON }));
    } catch {
      return null;
    }
  }

  /** The rivals' names, which know the player's own from here on. */
  private get names(): RivalNames {
    const { names } = this.hub.registry.get('arena');
    names.notMe(this.at.playerName?.());
    return names;
  }

  /** What this season's scores begin at. */
  private get from(): number {
    return this.hub.clock.season * SEASON;
  }

  /** Reads the boards for the rivals' names, once a visit and in nobody's way. */
  async learn(): Promise<void> {
    if (this.learned || !this.ready) return;
    this.learned = true;
    const { names } = this;
    for (const b of ['stars', 'daily'] as const) names.learn((await this.at.topScores(b).catch(() => [])).map((r) => r.name));
    await this.rows();
  }
}
