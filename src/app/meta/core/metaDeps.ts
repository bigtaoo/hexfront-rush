// What every system's panels are given (each panels.ts, found by ui/PanelBook.ts). Game is one as it
// stands, so `home` hands over the game itself, and a test needs only the part its panel uses.

import type { Ads } from '../../ads';
import type { MatchLaunch } from '../../matchLaunch';
import type { MetaHub } from './metaHub';

export interface MetaDeps {
  /** The save, the wallet, the clock and every system. */
  readonly hub: MetaHub;
  /** The rewarded ads: `offer` says what the button is, `watch` plays one. */
  readonly ads: Pick<Ads, 'offer' | 'watch'>;
  /** Starts a match: `start` one of the game's own kinds, `meta` one against a rival. */
  readonly launch: Pick<MatchLaunch, 'start' | 'meta'>;
}
