// The ads' own telemetry: what Bridge counts for the ads (requests, impressions) cannot say where
// in the game a rewarded offer stood, whether anybody tapped it, or which breaks the game passed
// over on purpose. Sent through the same channel as the funnel events (Platform.track, Bridge's
// analytics.send), with the same rules: fixed snake_case names, short values in the data, nothing
// that names or traces a player -- no id, no URL, no stack, no free text.
//
//   ad_rewarded_offer   a rewarded offer came on screen with its panel, {placement}
//   ad_rewarded_click   the player tapped it, {placement}
//   ad_rewarded_reward  the ad said `rewarded`: the bonus was granted, {placement}
//   ad_rewarded_fail    no bonus, {placement, why: 'closed' (on screen, left early) | 'failed'
//                       (never came on screen: no fill, refused, given up) | 'timeout' (no answer
//                       at all, adFlight.ts; one watched through after that is a reward as well)}
//   ad_rewarded_free    the bonus came without an ad, {placement}: the month card's (D651), or the
//                       one a day where the platform has no ads at all (D660)
//   ad_inter_request    an interstitial was asked of the platform at a break, {world, level}
//   ad_inter_shown      it came on screen, {world, level}
//   ad_inter_skip       none was shown, {world, level, why: 'early' (the game's rule: the tutorial
//                       and the first stages, ads.ts) | 'host' (the platform held it back or had
//                       none: Bridge's own interval, no fill) | 'paid' (the player bought no ads)
//                       | 'soon' (too few matches and too little time since the last one shown,
//                       interPace.ts) | 'replay' (a replay was left, D658)
//                       | 'timeout' (no answer at all, adFlight.ts)}
//
// Every one of them also says who the player is: {session, days, commander, payer} (playerFacts.ts).
//
// world/level are the match the break follows, as the level messages tag it (telemetry.ts levelTag).

import type { LevelTag, TrackData } from '../platform/types';
import type { MetaAd } from './meta/core/economy/ads';

/** Where a rewarded offer stands: the brief before a match, the loss screen's retry, or one of the
 *  meta game's (meta/core/economy/ads.ts). */
export type RewardPlacement = 'brief' | 'retry' | MetaAd;

export class AdTelemetry {
  /** The player's facts (playerFacts.ts) that go with every event; PageTelemetry sets it. */
  who: (() => TrackData) | null = null;

  constructor(private readonly send: (name: string, data: TrackData) => void) {}

  /** The offer at `p` came on screen with its panel, once per showing: ads.ts says it of the brief
   *  and the results, meta/home/AdSight.ts of the meta game's four. */
  offer(p: RewardPlacement): void {
    this.emit('ad_rewarded_offer', { placement: p });
  }

  click(p: RewardPlacement): void {
    this.emit('ad_rewarded_click', { placement: p });
  }

  /** The bonus at `p` was given without an ad: the month card's, or a platform's that has none. */
  free(p: RewardPlacement): void {
    this.emit('ad_rewarded_free', { placement: p });
  }

  /** How the rewarded ad the player asked for ended: earned, or why not; null: no answer in time. */
  rewardedEnd(p: RewardPlacement, earned: boolean | null, opened: boolean): void {
    if (earned) this.emit('ad_rewarded_reward', { placement: p });
    else this.emit('ad_rewarded_fail', { placement: p, why: earned === null ? 'timeout' : opened ? 'closed' : 'failed' });
  }

  interRequest(tag: LevelTag): void {
    this.emit('ad_inter_request', { world: tag.world, level: tag.level });
  }

  interShown(tag: LevelTag): void {
    this.emit('ad_inter_shown', { world: tag.world, level: tag.level });
  }

  interSkip(tag: LevelTag, why: 'early' | 'host' | 'paid' | 'replay' | 'soon' | 'timeout'): void {
    this.emit('ad_inter_skip', { world: tag.world, level: tag.level, why });
  }

  private emit(name: string, data: TrackData): void {
    try {
      this.send(name, { ...this.who?.(), ...data });
    } catch {
      /* telemetry never breaks the game */
    }
  }
}
