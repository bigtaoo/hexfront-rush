// The ads the game shows and the head start the rewarded one pays for.
//
// Two kinds, both through the platform (platform/types.ts):
// - the interstitial at a natural break after a match (the results' Again, Menu, Next stage,
//   Watch replay). Where one fits is the game's call, and it passes over the breaks after the
//   tutorial and the first short stages (interstitialFits). How often one is shown is the host's
//   call alone: Playgama's Required steps 7 forbid a cooldown of our own, so every fitting break
//   asks, and Bridge skips a call that comes too early (minimumDelayBetweenInterstitial).
// - the rewarded ad, asked for by the player alone, for the head start (headStart.ts): offered on
//   the brief before a stage or the daily, and on the results after a loss, where it starts the
//   retry at once with the gold. The bonus is granted only when the ad said `rewarded`
//   (Platform.rewarded resolves true), never on a bare close.
// Either way the ad is on screen over the canvas, so the game pauses and mutes while it is there
// and picks up when it goes (PauseState.refresh). Only one ad is in flight at a time.
//
// A tap that lands while one is in flight is not dropped. There is a real gap between asking for
// an ad and the ad opening -- the host still has to fetch it -- and the panel underneath is live
// the whole time. What the player taps in that gap becomes what happens when the ad is gone: the
// last ask wins, so tapping Again and then Menu ends on the menu rather than in a match, and no
// button is ever quietly dead.

import type { LevelTag } from '../platform/types';
import { AdTelemetry, type RewardPlacement } from './adTelemetry';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';
import { HeadStart, headStartSecs } from './headStart';
import { levelTag, ONLINE_TAG } from './telemetry';

/** The campaign's first stages (1-1 is the tutorial the first time, 1-2 the first real match)
 *  are short and every player goes through them: no interstitial after either. */
export const NO_AD_STAGES = 2;

/** Whether an interstitial fits the break after `m`: not after the tutorial and the campaign's
 *  first NO_AD_STAGES stages (the hard campaign's are later content and count as any other). */
export function interstitialFits(m: MatchKind): boolean {
  return !(m.kind === 'stage' && !m.hard && m.id < NO_AD_STAGES);
}


export class Ads {
  /** An ad is on screen: one of the pauses that silence the game. */
  private onScreen = false;
  /** An ad was asked for and has not come back yet. */
  private pending = false;
  /** What to do once it is: the last thing the player asked for. */
  private queued: (() => void) | null = null;
  /** The head start, earned by a rewarded ad and spent on the next match it was earned for. */
  readonly headStart = new HeadStart();
  readonly tele: AdTelemetry;
  /** The tag the match just over went out under (level_completed / level_failed); null: none. */
  private ended: LevelTag | null = null;

  constructor(private readonly g: Game) {
    this.tele = new AdTelemetry((name, data) => this.g.platform.track(name, data));
  }

  /** An ad is on screen (Game's pause reads this). */
  get paused(): boolean {
    return this.onScreen;
  }
  /** The ad is not on screen after all, whatever its promise says (PauseState.wake, D185): the
   *  promise still settles the ad's own business when it comes. */
  offScreen(): void {
    this.onScreen = false;
  }
  /** An ad is on its way or on screen. */
  get busy(): boolean {
    return this.pending;
  }

  /** A match came to its result, reported under `tag` (the results call this every time). */
  matchOver(tag: LevelTag | undefined): void {
    this.ended = tag ?? null;
  }

  /** The match a break follows, as the level messages tagged it: the tutorial is the tutorial
   *  there, which its stage alone no longer says once it is done. Online and replays have no stage. */
  private breakTag(): LevelTag {
    const g = this.g;
    if (g.mode === 'online') return ONLINE_TAG;
    if (g.mode === 'watch') return { world: 'replay', level: '0' };
    return this.ended ?? levelTag(g.match);
  }

  /** From the results: an interstitial first where one fits, then `then`. An ad that fails or is
   *  held back by the host is simply not shown -- `then` runs either way -- and a second tap while
   *  one is in flight replaces what happens after it rather than starting a second ad. */
  afterAd(then: () => void): void {
    this.queued = then;
    if (this.pending) return;
    const g = this.g, tag = this.breakTag();
    if (g.mode !== 'online' && g.mode !== 'watch' && !interstitialFits(g.match)) {
      this.tele.interSkip(tag, 'early');
      return this.run();
    }
    this.pending = true;
    this.tele.interRequest(tag);
    g.platform
      .midgame(() => {
        this.tele.interShown(tag);
        this.screen(true);
      })
      .catch(() => false)
      .then((shown) => {
        if (!shown) this.tele.interSkip(tag, 'host');
        this.pending = false;
        this.screen(false);
        this.run();
      });
  }

  /** Act as soon as no ad is in flight, showing none. The brief's Play: tapping it while the
   *  rewarded ad is still coming used to do nothing at all; now the match starts when the ad is
   *  over, with the gold it earned. */
  whenFree(then: () => void): void {
    if (this.pending) this.queued = then;
    else then();
  }

  /** The brief's offer: a rewarded ad the player asked for; watched through, the next match of
   *  this stage starts with the head start. */
  watchForHeadStart(): void {
    this.rewardedFor('brief', () => {
      if (this.g.state === 'brief') this.showBrief();
    });
  }

  /** The loss screen's offer: watched through, the retry starts at once with the head start (no
   *  interstitial on top); skipped or failed, the results stay as they were. A button tapped
   *  while the ad was coming wins over the retry, and the gold then waits for this match. */
  watchForRetry(): void {
    this.rewardedFor('retry', (ok, tapped) => {
      if (ok && !tapped && this.g.state === 'result') this.g.again();
      else if (this.g.state === 'result') this.showRetry(true);
    });
  }

  /** The brief's offer, drawn for the match it is about; `opening`: the brief has just come up,
   *  so an offer on it is one exposure (a redraw while it stays up is not another). */
  showBrief(opening = false): void {
    const g = this.g, m = g.match;
    const shown = this.headStart.show(m, g.platform.rewardedReady(), headStartSecs(m, g.save));
    if (opening && shown) this.tele.offer('brief');
  }

  /** The results' retry offer: after a loss (`lost`) in a stage or the daily played solo, where a
   *  rewarded ad can play; hidden otherwise, and once the head start for this match is already
   *  waiting. `opening` as for the brief. */
  showRetry(lost: boolean, opening = false): void {
    const g = this.g, m = g.match;
    const offer = lost && g.mode === 'solo' && m.kind !== 'quick' && g.platform.rewardedReady();
    const shown = this.headStart.showRetry(m, offer, headStartSecs(m, g.save));
    if (opening && shown) this.tele.offer('retry');
  }

  /** One rewarded ad for the head start at `p`; `done(earned, tapped)` once it is over, with
   *  whether something else was tapped meanwhile (that runs right after). Asked for while an
   *  interstitial is still out (the results' Next, then the retry offer), it is what comes after
   *  that one, as any later tap is: the offer used to do nothing at all then. */
  private rewardedFor(p: RewardPlacement, done: (earned: boolean, tapped: boolean) => void): void {
    const hs = this.headStart, m = this.g.match;
    if (hs.busy || m.kind === 'quick' || hs.readyFor(m)) return;
    if (this.pending) return void (this.queued = () => this.rewardedFor(p, done));
    this.g.sound.play('tap');
    this.tele.click(p);
    hs.busy = this.pending = true;
    this.redraw(p);
    let opened = false;
    this.g.platform
      .rewarded(() => {
        opened = true;
        this.screen(true);
      })
      .catch(() => false)
      .then((ok) => {
        hs.busy = this.pending = false;
        this.screen(false);
        this.tele.rewardedEnd(p, ok, opened);
        // the bonus is recorded before whatever was tapped meanwhile runs, so a Play tapped
        // during the ad starts the match with it
        if (ok) hs.earned(m);
        const tapped = this.queued !== null;
        done(ok, tapped);
        this.run();
      });
  }

  private redraw(p: RewardPlacement): void {
    if (p === 'brief') this.showBrief();
    else this.showRetry(true);
  }

  private run(): void {
    const then = this.queued;
    this.queued = null;
    then?.();
  }

  private screen(on: boolean): void {
    this.onScreen = on;
    this.g.pause.refresh();
  }
}
