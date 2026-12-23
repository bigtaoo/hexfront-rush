// The day's uses of the meta game's rewarded placements (economy/ads.ts). They start over by
// being read on another day; the platform's own readiness is not asked here (ads.ts Ads.watch).

import type { Save } from '../../save';
import { CARD_FREE, META_ADS, type MetaAd } from './economy/ads';
import type { MetaClock } from './metaClock';
import type { MetaGate } from './metaGate';

export class AdQuota {
  constructor(private readonly save: () => Save, private readonly clock: MetaClock, private readonly gate: MetaGate) {}

  /** Uses left today; 0 with the meta game off. */
  left(p: MetaAd): number {
    if (!this.gate.on) return 0;
    const day = this.clock.dayKey, { ads } = this.save().meta;
    return Math.max(0, META_ADS[p] - (ads.day === day ? (ads.used[p] ?? 0) : 0));
  }

  /** The month card gives this one without an ad. */
  free(p: MetaAd): boolean {
    return CARD_FREE.has(p) && this.gate.built('shop') && this.save().meta.pay.card >= this.clock.dayKey;
  }

  /** Counts one use, and says whether there was one left. The save is written by whoever gives
   *  the bonus (Ads.watch). */
  use(p: MetaAd): boolean {
    if (this.left(p) <= 0) return false;
    const day = this.clock.dayKey, { ads } = this.save().meta;
    if (ads.day !== day) {
      ads.day = day;
      ads.used = {};
    }
    ads.used[p] = (ads.used[p] ?? 0) + 1;
    return true;
  }
}
