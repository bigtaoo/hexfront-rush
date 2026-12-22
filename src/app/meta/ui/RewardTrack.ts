// Levels one under the other with what each gives: the season pass (a free and a paid side), the
// commander's road and the funds (one side). It opens at the level the player is on.

import type { Reward } from '../core/reward';
import { el, fill } from './el';
import { RewardTile, type TileOpts } from './RewardTile';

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
  private at = 0;

  /** `columns`: the sides' names; one or two. `onTake(lv, side)` for a tile that is ready. */
  constructor(columns: readonly string[], private readonly onTake: (lv: number, side: number) => void) {
    this.el = el('div', `m-track2 n${columns.length}`, this.head, this.rows);
    fill(this.head, ...columns.map((c) => el('span', '', c)));
    this.head.classList.toggle('hidden', columns.every((c) => !c));
  }

  set(level: number, levels: readonly TrackLevel[]): void {
    const at = levels.findIndex((l) => l.lv >= level);
    // past the last level (the track is done) it opens at its end, not back at its start
    this.at = at < 0 ? Math.max(0, levels.length - 1) : at;
    fill(this.rows, ...levels.map((l) => {
      const node = el('span', 'm-node', String(l.lv));
      const sides = l.sides.map((s, i) => el('div', `m-tside s${i}`, ...(s?.rewards ?? []).map((r) => this.tile(r, s!, l.lv, i))));
      const row = el('li', `${l.lv <= level ? 'past' : ''}${l.lv === level ? ' here' : ''}`, sides[0], node, sides[1]);
      return row;
    }));
  }

  /** Brings the player's level into sight; call it once the panel is on the screen. */
  reveal(): void {
    this.rows.children[this.at]?.scrollIntoView({ block: 'center' });
  }

  private tile(r: Reward, s: TrackSide, lv: number, side: number): HTMLElement {
    return new RewardTile(r, { state: s.state, size: 's', onTap: s.state === 'ready' ? () => this.onTake(lv, side) : undefined }).el;
  }
}
