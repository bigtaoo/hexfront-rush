// A wide card with a picture: the ways to play on the adventure page. Locked, it says what opens it and
// still answers a tap, so the panel can say it in full. A banner's own picture (bn_*) fills the card,
// with the words on a dark plate over it; any other icon stands at the left.

import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon, wholeCard } from './MetaIcon';
import { RedDot } from './RedDot';
import { mark } from './RewardTile';

export interface BannerOpts {
  key: string;
  icon: IconName;
  title: string;
  sub?: string;
  /** At the right end: "3/5", a countdown's element. */
  right?: string | HTMLElement;
  /** What opens it; set, the card is locked. */
  locked?: string;
  dot?: boolean;
}

export class BannerCard {
  readonly el: HTMLButtonElement = el('button', 'm-banner');

  constructor(private o: BannerOpts, onTap: (key: string) => void) {
    this.el.type = 'button';
    this.el.addEventListener('click', () => onTap(this.o.key));
    this.set(o);
  }

  set(o: BannerOpts): void {
    this.o = o;
    const whole = wholeCard(o.icon);
    this.el.classList.toggle('locked', !!o.locked);
    this.el.classList.toggle('whole', !!whole);
    fill(
      this.el,
      whole ?? icon(o.icon),
      el('span', 'm-bnText', el('b', '', o.title), (o.locked ?? o.sub) && el('small', '', o.locked ?? o.sub)),
      o.locked ? mark('locked') : o.right && el('span', 'm-right', o.right),
      o.dot && new RedDot(true).el,
    );
  }
}
