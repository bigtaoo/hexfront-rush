// The button of the meta screens: the menu's own .btn (index.html) with what these screens add to it, a
// price, a picture, the ad sign, a red dot. An action that takes time holds the button until it is
// done: a second tap on a purchase under way must not be a second purchase. One that plays an ad is held
// until the ad is over (adWait.ts), and one whose action failed says so on whatever screen it is (D657).

import { adWait } from '../../adWait';
import { faultReport } from '../../../shared/faultReport';
import { faultDetail } from '../../faultText';
import { pageToast } from '../../pageToast';
import { el, fill } from './el';
import { icon } from './MetaIcon';
import type { IconName } from './iconList';
import { M } from './MetaLang';
import { RedDot } from './RedDot';
import { short } from './words';

/** What a button costs. `lacking` paints the number red; the button still answers, so the system can
 *  say what is missing and where it comes from. */
export interface Price {
  icon: IconName;
  n: number;
  lacking?: boolean;
}

export interface ButtonOpts {
  label: string;
  onTap: () => void | Promise<unknown>;
  /** go: the panel's one main action (green). gold: a reward or a purchase. wood: the rest. */
  kind?: 'go' | 'gold' | 'wood';
  /** s: in a row, beside other things. */
  size?: 'm' | 's';
  icon?: IconName;
  price?: Price | null;
  /** The reward is for watching an ad. */
  ad?: boolean;
  /** A small word on the corner: "-60%". */
  tag?: string;
  off?: boolean;
  dot?: boolean;
}

/** The film strip that says "an ad": drawn here, it is on many buttons and must be sharp at 16 px. */
export const AD_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
  '<path d="M10 9v6l5-3z" fill="currentColor"/></svg>';

export class MetaButton {
  readonly el: HTMLButtonElement = el('button', '');
  private readonly dot = new RedDot();
  private busy = false;

  constructor(private o: ButtonOpts) {
    this.el.type = 'button';
    this.el.addEventListener('click', () => void this.press());
    this.draw();
  }

  set(o: Partial<ButtonOpts>): void {
    this.o = { ...this.o, ...o };
    this.draw();
  }

  /** Runs the action, once at a time. Also what a key does. Never throws: a tap that did nothing and
   *  said nothing looked like a dead button. */
  async press(): Promise<void> {
    if (this.busy || this.o.off || adWait.on(this.el)) return;
    if (this.o.ad) adWait.mark(this.el);
    try {
      const run = this.o.onTap();
      if (!run) return;
      this.hold(true);
      await run;
    } catch (err) {
      faultReport.report('button', faultDetail(err));
      pageToast.show(M('ui.failed'));
    } finally {
      if (this.busy) this.hold(false);
    }
  }

  private hold(on: boolean): void {
    this.busy = on;
    this.el.classList.toggle('busy', on);
    this.el.setAttribute('aria-busy', String(on));
  }

  private draw(): void {
    const { label, kind = 'go', size = 'm', price, ad, tag, off } = this.o;
    const b = this.el;
    b.className = `btn mbtn${kind === 'go' ? '' : ` ${kind}`}${size === 's' ? ' s' : ''}${this.busy ? ' busy' : ''}`;
    b.disabled = !!off;
    const film = ad ? el('span', 'm-ad') : null;
    if (film) film.innerHTML = AD_SVG;
    const cost = price
      ? el('span', `m-price${price.lacking ? ' lacking' : ''}`, icon(price.icon), price.n > 0 ? short(price.n) : M('ui.free'))
      : null;
    this.dot.set(!!this.o.dot);
    fill(b, film, this.o.icon && icon(this.o.icon), label && el('span', 'm-lbl', label), cost, tag && el('span', 'm-tag', tag), this.dot.el);
    if (ad) b.setAttribute('aria-label', `${label} (${M('ui.ad')})`);
    else b.removeAttribute('aria-label');
  }
}
