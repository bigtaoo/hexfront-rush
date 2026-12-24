// When an offer of a rewarded ad on the meta game's panels has come on screen (D651). The panels only
// draw their button; whether it can be seen depends on the panel over it, on a card not picked yet, on
// how far the list is scrolled. So the panel is looked at, a few times a second, until the button with
// the film on it is to be seen: that is one offer. The month card's button has no film and is no offer.

import type { MetaAd } from '../core/economy/ads';

/** The panel each placement's button stands on. */
const PLACES: Readonly<Record<string, MetaAd>> = { idle: 'idle_rush', recruit: 'free_pull', 'rewards.flip': 'flip_all', 'mounts.eggs': 'hatch_rush' };
export const LOOK_MS = 300;
/** Offers told of in one session. */
export const MAX_OFFERS = 12;

export class AdSight {
  private timer: ReturnType<typeof setInterval> | null = null;
  private said = 0;

  constructor(private readonly offer: (p: MetaAd) => void) {}

  /** A panel was opened: `el` is all of it. */
  watch(id: string, el: HTMLElement): void {
    const place = PLACES[id];
    if (!place || this.said >= MAX_OFFERS) return;
    this.stop();
    this.timer = setInterval(() => {
      if (!el.isConnected) return this.stop();
      if (!this.seen(el)) return;
      this.stop();
      this.said++;
      this.offer(place);
    }, LOOK_MS);
  }

  private seen(el: HTMLElement): boolean {
    return [...el.querySelectorAll('.m-ad')].some((film) => {
      const b = film.closest('button');
      if (!b || !b.getClientRects().length || b.closest('[inert]')) return false;
      const { top, bottom } = b.getBoundingClientRect(), mid = (top + bottom) / 2;
      return mid >= 0 && mid <= innerHeight;
    });
  }

  private stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
