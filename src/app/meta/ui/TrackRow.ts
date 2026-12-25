// One level of a RewardTrack: its number, and what each side gives there. Kept from one drawing to the
// next, so that a claim changes its own tile and no other (D682).

import { el, fill } from './el';
import type { Row } from './KeyedList';
import { RewardTile } from './RewardTile';
import type { TrackLevel, TrackSide } from './RewardTrack';

export interface TrackItem extends TrackLevel {
  key: string;
  /** The level the player is on. */
  at: number;
}

export class TrackRow implements Row<TrackItem> {
  readonly el: HTMLElement;
  private readonly sides: HTMLElement[];
  /** What each side was drawn with. */
  private readonly was: string[] = [];

  constructor(it: TrackItem, private readonly onTake: (lv: number, side: number) => void) {
    this.sides = it.sides.map((_, i) => el('div', `m-tside s${i}`));
    this.el = el('li', '', this.sides[0], el('span', 'm-node', String(it.lv)), this.sides[1]);
    this.set(it);
  }

  set({ lv, at, sides }: TrackItem): void {
    this.el.classList.toggle('past', lv <= at);
    this.el.classList.toggle('here', lv === at);
    sides.forEach((s, i) => {
      const now = JSON.stringify(s);
      if (now === this.was[i]) return;
      this.was[i] = now;
      fill(this.sides[i]!, ...(s?.rewards ?? []).map((r) => this.tile(r, s!, lv, i)));
    });
  }

  private tile(r: TrackSide['rewards'][number], s: TrackSide, lv: number, side: number): HTMLElement {
    return new RewardTile(r, { state: s.state, size: 's', onTap: s.state === 'ready' ? () => this.onTake(lv, side) : undefined }).el;
  }
}
