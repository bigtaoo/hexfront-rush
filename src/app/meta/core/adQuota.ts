// The day's uses of the meta game's rewarded placements (economy/ads.ts), and of the head start's ads
// (D659), which are there with the meta game off as well. They start over by being read on another
// day; the platform's own readiness is not asked here (ads.ts Ads.watch).
//
// Where the platform has no ads at all, what the month card gives without one is free for everybody,
// once a day (D660): its button would never be there otherwise. The other two placements stay out:
// a pull and an egg have a way of their own without an ad.

import type { Save } from '../../save';
import { CARD_FREE, META_ADS, type MetaAd } from './economy/ads';
import type { MetaClock } from './metaClock';
import type { MetaGate } from './metaGate';

/** Head starts a day, the brief's and the retry's together. */
export const HEAD_STARTS = 6;
/** What they are counted under, next to the placements. */
const HEAD_START = 'head_start';
/** Free uses a day where there are no ads. */
const FREE_A_DAY = 1;

export class AdQuota {
  /** The platform has no ads; false while it has not said so (PageWiring sets it). */
  adless: () => boolean = () => false;

  constructor(private readonly save: () => Save, private readonly clock: MetaClock, private readonly gate: MetaGate) {}

  /** Uses left today; 0 with the meta game off. */
  left(p: MetaAd): number {
    return this.gate.on ? this.leftOn(this.clock.dayKey, p) : 0;
  }

  /** Uses had today. */
  used(p: MetaAd): number {
    return this.countOn(this.clock.dayKey, p);
  }

  /** This one comes without an ad: the month card gives it, or the platform has none. */
  free(p: MetaAd): boolean {
    return this.byCard(this.clock.dayKey, p) || this.byPlatform(p);
  }

  /** Counts one use, and says whether there was one left. The save is written by whoever gives
   *  the bonus (Ads.watch). */
  use(p: MetaAd): boolean {
    if (!this.gate.on) return false;
    // one reading for both: at midnight the use would be taken from the day after (D629)
    const day = this.clock.dayKey;
    if (this.leftOn(day, p) <= 0) return false;
    this.add(day, p);
    return true;
  }

  /** Head starts left today. */
  get boosts(): number {
    return Math.max(0, HEAD_STARTS - this.countOn(this.clock.dayKey, HEAD_START));
  }

  /** Counts a head start that was earned. */
  useBoost(): void {
    this.add(this.clock.dayKey, HEAD_START);
  }

  private leftOn(day: number, p: MetaAd): number {
    const cap = this.byPlatform(p) && !this.byCard(day, p) ? FREE_A_DAY : META_ADS[p];
    return Math.max(0, cap - this.countOn(day, p));
  }

  private countOn(day: number, what: string): number {
    const { ads } = this.save().meta;
    return ads.day === day ? (ads.used[what] ?? 0) : 0;
  }

  private add(day: number, what: string): void {
    const { ads } = this.save().meta;
    if (ads.day !== day) {
      ads.day = day;
      ads.used = {};
    }
    ads.used[what] = (ads.used[what] ?? 0) + 1;
  }

  private byCard(day: number, p: MetaAd): boolean {
    return CARD_FREE.has(p) && this.gate.built('shop') && this.save().meta.pay.card >= day;
  }

  private byPlatform(p: MetaAd): boolean {
    return CARD_FREE.has(p) && this.gate.on && this.adless();
  }
}
