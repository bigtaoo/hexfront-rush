// One reward: its picture, how many, its quality in the edge. The same tile in a row, a pop-up, a task
// and the season's track.

import type { Reward } from '../core/reward';
import { el, fill } from './el';
import { icon, rewardIcon } from './MetaIcon';
import { rewardName, rewardRarity, short, type Rarity } from './words';

export interface TileOpts {
  /** ready: may be taken now. taken: a tick over it. locked: a lock over it. */
  state?: 'plain' | 'ready' | 'taken' | 'locked';
  /** Its quality where the reward does not say it itself (relics, gear). */
  rarity?: Rarity;
  /** The system's own name for it, for a screen reader and the pop-up. */
  name?: string;
  size?: 's' | 'm' | 'l';
  onTap?: (r: Reward) => void;
}

const MARK: Readonly<Record<string, string>> = {
  taken: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  locked: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
};
/** A tick or a lock laid over a tile, a grid's place or a row. */
export function mark(kind: 'taken' | 'locked'): HTMLElement {
  const m = el('span', `m-mark ${kind}`);
  m.setAttribute('aria-hidden', 'true');
  m.innerHTML = MARK[kind]!;
  return m;
}

export class RewardTile {
  readonly el: HTMLElement;

  constructor(private r: Reward, private o: TileOpts = {}) {
    // a tile that does nothing is no button: Tab goes past it
    this.el = el(o.onTap ? 'button' : 'span', '');
    if (o.onTap) {
      (this.el as HTMLButtonElement).type = 'button';
      this.el.addEventListener('click', () => this.o.onTap?.(this.r));
    }
    this.draw();
  }

  set(r: Reward, o: TileOpts = {}): void {
    this.r = r;
    this.o = { ...this.o, ...o };
    this.draw();
  }

  private draw(): void {
    const { state = 'plain', size = 'm' } = this.o;
    const q = this.o.rarity ?? rewardRarity(this.r);
    this.el.className = `m-tile ${state} ${size}${q === null ? '' : ` q${q}`}`;
    this.el.setAttribute('aria-label', `${this.o.name ?? rewardName(this.r)} ×${this.r.n}`);
    if (!this.o.onTap) this.el.setAttribute('role', 'img');
    fill(this.el, icon(rewardIcon(this.r)), el('b', 'm-n', short(this.r.n)), (state === 'taken' || state === 'locked') && mark(state));
  }
}
