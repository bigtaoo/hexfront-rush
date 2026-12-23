// One nest in the nests' panel: empty, an egg and its hours, hatched, or still locked. Its main button
// stays the same button through all of them, so that a key or a thumb on it stays where it is.

import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import { el, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { MetaIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { ProgressBar } from '../ui/ProgressBar';
import { clockText } from '../ui/words';
import { eggIcon, eggName } from './mountText';
import type { Nest } from './Nests';

/** What the row's buttons can do now. */
export interface NestState {
  nest: Nest;
  /** Eggs in the purse. */
  eggs: number;
  /** Gems to end the wait, and whether there are as many. */
  price: number;
  lacking: boolean;
  /** How the ad can be had; null: not at all, and then there is no button for it. */
  ad: 'free' | 'ad' | null;
}
export type NestAct = 'lay' | 'pay' | 'hatch' | 'rush';

export class NestRow {
  readonly el: HTMLElement;
  private readonly pic = new MetaIcon('slot_empty', 'm');
  private readonly name = el('span', 'm-rowTitle m-fitWord');
  private readonly state = el('span', 'm-hint');
  private readonly bar = new ProgressBar(0, 1, '', 'gold');
  private readonly go: MetaButton;
  private readonly ad: MetaButton;
  private what: NestAct | null = null;

  constructor(private readonly i: number, act: (what: NestAct, i: number) => void) {
    this.go = new MetaButton({ label: '', size: 's', onTap: () => void (this.what && act(this.what, i)) });
    this.ad = new MetaButton({ label: M('mounts.sooner', { n: E.adHours }), size: 's', kind: 'gold', onTap: () => act('rush', i) });
    this.bar.el.setAttribute('aria-hidden', 'true'); // the time is written out above it
    this.el = el(
      'div', 'm-row m-mounts-nest', this.pic.el,
      el('div', 'm-rowText', this.name, this.state, this.bar.el),
      el('div', 'm-mounts-acts', this.go.el, this.ad.el),
    );
  }

  set({ nest, eggs, price, lacking, ad }: NestState): void {
    const { egg, opensAt, ready, left, ms } = nest, waits = egg >= 0 && !ready;
    this.what = opensAt ? null : egg < 0 ? 'lay' : ready ? 'hatch' : 'pay';
    this.pic.set(opensAt ? 'slot_locked' : egg < 0 ? 'slot_empty' : eggIcon(egg));
    text(this.name, egg < 0 ? M('mounts.nest', { n: this.i + 1 }) : eggName(egg));
    text(this.state, opensAt ? M('ui.unlockAt', { n: opensAt }) : egg < 0 ? M('ui.empty') : ready ? M('mounts.ready') : clockText(left));
    this.bar.set(ms - left, ms, '');
    this.bar.el.classList.toggle('hidden', !waits);
    this.el.classList.toggle('ready', ready);
    if (this.what === 'lay') this.go.set({ label: M('mounts.lay'), kind: eggs ? 'go' : 'wood', price: null, dot: eggs > 0 });
    else if (this.what === 'hatch') this.go.set({ label: M('mounts.hatch'), kind: 'go', price: null, dot: true });
    else if (this.what === 'pay') this.go.set({ label: M('mounts.now'), kind: 'wood', price: { icon: 'rw_gems', n: price, lacking }, dot: false });
    this.go.el.classList.toggle('hidden', !this.what);
    this.ad.set({ ad: ad === 'ad' });
    this.ad.el.classList.toggle('hidden', !waits || !ad);
  }
}
