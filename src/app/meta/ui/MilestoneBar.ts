// A bar with chests along it: the day's activity, the campaign's star chests. Each chest is a button
// (at 44 px: index.html's own floor) that opens when it is ready and says what is in it before.

import { el, fill, tap } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { ProgressBar } from './ProgressBar';
import { RedDot } from './RedDot';

export interface Milestone {
  /** Where on the bar, in the bar's own units. */
  at: number;
  state: 'wait' | 'ready' | 'taken';
  /** The closed chest; `chest_wood` without. The open one is the same name with _open. */
  chest?: 'chest_wood' | 'chest_silver' | 'chest_gold';
}

export class MilestoneBar {
  readonly el: HTMLElement;
  private readonly bar = new ProgressBar(0, 1, '', 'gold');
  private readonly row = el('div', 'm-miles');

  constructor(value: number, stops: readonly Milestone[], private readonly onTap: (i: number) => void) {
    this.el = el('div', 'm-mile', this.row, this.bar.el);
    this.set(value, stops);
  }

  set(value: number, stops: readonly Milestone[]): void {
    const max = stops.reduce((m, s) => Math.max(m, s.at), 1);
    this.bar.set(value, max, '');
    fill(this.row, ...stops.map((s, i) => this.stop(s, i, max)));
  }

  private stop(s: Milestone, i: number, max: number): HTMLElement {
    const name = `${s.chest ?? 'chest_wood'}${s.state === 'taken' ? '_open' : ''}` as IconName;
    const b = tap(`m-stop ${s.state}`, () => this.onTap(i), String(s.at), icon(name), el('span', 'm-at', String(s.at)), s.state === 'ready' && new RedDot(true).el);
    b.style.left = `${((s.at / max) * 100).toFixed(2)}%`;
    return b;
  }
}
