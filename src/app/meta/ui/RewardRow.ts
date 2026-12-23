// Several rewards side by side; they go on into a second line rather than off the edge.

import type { Reward } from '../core/reward';
import { el, fill } from './el';
import { RewardTile, type TileOpts } from './RewardTile';

export class RewardRow {
  readonly el: HTMLElement = el('div', 'm-rewards');

  constructor(rewards: readonly Reward[], private o: TileOpts = {}) {
    this.set(rewards);
  }

  set(rewards: readonly Reward[], o: TileOpts = {}): void {
    this.o = { ...this.o, ...o };
    fill(this.el, ...rewards.map((r) => new RewardTile(r, this.o).el));
  }
}
