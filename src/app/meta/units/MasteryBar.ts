// A troop's mastery (D301, mastery.ts) on its own page: the three tiers the codex has always counted,
// and how many more to field for the next. What it opens is as it was: from the second tier on the page
// shows all of the troop's numbers.

import { T } from '../../../shared/i18n';
import { nextAt, TIERS, tierOf } from '../../mastery';
import { el, fill, text } from '../ui/el';
import { ProgressBar } from '../ui/ProgressBar';

export class MasteryBar {
  private readonly name = el('span', 'm-units-mxName');
  private readonly pips = el('span', 'm-units-pips');
  private readonly bar = new ProgressBar(0, 1);
  readonly el: HTMLElement = el('div', 'm-units-mx', el('div', 'm-line', this.name, this.pips), this.bar.el);

  constructor(key: string, n: number) {
    this.pips.setAttribute('aria-hidden', 'true'); // the words beside them say the same
    this.set(key, n);
  }

  /** `n` of troop `key` fielded so far. */
  set(key: string, n: number): void {
    const tier = tierOf(n, 'units', key), next = nextAt(n, 'units', key), says = T('cx_fielded', { n });
    text(this.name, T('cx_mastery', { n: tier, m: TIERS }));
    fill(this.pips, ...Array.from({ length: TIERS }, (_, i) => el('i', i < tier ? 'on' : '')));
    this.bar.set(n, next || n, next ? `${says} / ${next}` : says);
    this.bar.el.setAttribute('aria-label', says);
  }
}
