// One row of a list: a task, a rank, an offer, a recording. A picture or a place at the left, what it
// is and how far along in the middle, what it gives and the button at the right.

import type { Reward } from '../core/reward';
import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { MetaButton, type ButtonOpts } from './MetaButton';
import { ProgressBar } from './ProgressBar';
import { RewardRow } from './RewardRow';
import { mark } from './RewardTile';

export interface RowItem {
  key: string;
  title: string;
  icon?: IconName;
  /** A place in a ranking, instead of a picture. */
  rank?: number;
  sub?: string;
  bar?: { value: number; max: number };
  rewards?: readonly Reward[];
  button?: ButtonOpts;
  /** Words at the right end: a score, a time. */
  right?: string | HTMLElement;
  /** me: the player's own line. taken: done with, dimmed under a tick. */
  state?: 'plain' | 'me' | 'taken';
}

export class ListRow {
  readonly el: HTMLElement = el('li', 'm-row');
  private readonly button = new MetaButton({ label: '', onTap: () => undefined, size: 's' });

  constructor(item: RowItem) {
    this.set(item);
  }

  set(r: RowItem): void {
    const { state = 'plain' } = r;
    this.el.className = `m-row ${state}${r.rank !== undefined && r.rank <= 3 ? ` top${r.rank}` : ''}`;
    // one button kept through every change: it holds a claim under way (MetaButton.press)
    if (r.button) this.button.set({ icon: undefined, price: null, ad: false, tag: '', off: false, dot: false, kind: 'go', size: 's', ...r.button });
    fill(
      this.el,
      r.rank !== undefined ? el('b', 'm-rank', String(r.rank)) : r.icon && icon(r.icon, 'm'),
      el(
        'div', 'm-rowText',
        el('b', 'm-rowTitle m-fitWord', r.title),
        r.sub && el('small', '', r.sub),
        r.bar && new ProgressBar(r.bar.value, r.bar.max).el,
        r.rewards && new RewardRow(r.rewards, { size: 's' }).el,
      ),
      r.right && el('div', 'm-right', r.right),
      state === 'taken' ? mark('taken') : r.button && this.button.el,
    );
  }
}
