// Levels one under the other with what each gives: the season pass (a free and a paid side), the
// commander's road and the funds (one side). It opens at the level the player is on. A level keeps its row
// from one drawing to the next: the pass has 60 with two sides, and a claim changes one tile (D682).

import type { Reward } from '../core/reward';
import { el, fill } from './el';
import { KeyedList } from './KeyedList';
import type { TileOpts } from './RewardTile';
import { TrackRow, type TrackItem } from './TrackRow';

export interface TrackSide {
  rewards: readonly Reward[];
  state: NonNullable<TileOpts['state']>;
}
export interface TrackLevel {
  lv: number;
  /** One entry per column, in the columns' order; null where a side gives nothing at this level. */
  sides: ReadonlyArray<TrackSide | null>;
}

export class RewardTrack {
  readonly el: HTMLElement;
  private readonly head = el('div', 'm-trackHead');
  private readonly rows = el('ol', 'm-trackRows');
  private readonly list: KeyedList<TrackItem>;
  private at = 0;

  /** `columns`: the sides' names; one or two. `onTake(lv, side)` for a tile that is ready. */
  constructor(columns: readonly string[], onTake: (lv: number, side: number) => void) {
    this.el = el('div', `m-track2 n${columns.length}`, this.head, this.rows);
    fill(this.head, ...columns.map((c) => el('span', '', c)));
    this.head.classList.toggle('hidden', columns.every((c) => !c));
    this.list = new KeyedList(this.rows, (it) => new TrackRow(it, onTake));
  }

  set(level: number, levels: readonly TrackLevel[]): void {
    const at = levels.findIndex((l) => l.lv >= level);
    // past the last level (the track is done) it opens at its end, not back at its start
    this.at = at < 0 ? Math.max(0, levels.length - 1) : at;
    this.list.sync(levels.map((l) => ({ ...l, key: String(l.lv), at: level })));
  }

  /** Brings the player's level into sight; call it once the panel is on the screen. */
  reveal(): void {
    this.rows.children[this.at]?.scrollIntoView({ block: 'center' });
  }
}
