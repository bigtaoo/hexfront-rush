// The ads the game shows and the head start the rewarded one pays for.
//
// Two kinds, both through the platform (platform/types.ts):
// - the interstitial at a natural break after a match (the results' Again, Menu, Next stage,
//   Watch replay). Where one fits is the game's call, and it passes over the breaks after the
//   tutorial and the first short stages (interstitialFits), after a replay, and those too soon
//   after the last one shown (interPace.ts, D658; D158 had left that to the host alone). Bridge
//   still skips a call that comes too early for it (minimumDelayBetweenInterstitial).
// - the rewarded ad, asked for by the player alone, for the head start (headStart.ts): offered on
//   the brief before a stage or the daily, and on the results after a loss, where it starts the
//   retry at once with the gold. The bonus is granted only when the ad said `rewarded`
//   (Platform.rewarded resolves true), never on a bare close; HEAD_STARTS a day in all (D659).
// - the rewarded ads of the meta game's own placements (watch), each a few times a day.
// Any of them is on screen over the canvas, so the game pauses and mutes while it is
// there and picks up when it goes (PauseState.refresh). Only one ad is in flight at a time.
//
// A tap that lands while one is in flight is not dropped. There is a real gap between asking for
// an ad and the ad opening -- the host still has to fetch it -- and the panel underneath is live
// the whole time. What the player taps in that gap becomes what happens when the ad is gone: the
// last ask wins, so tapping Again and then Menu ends on the menu rather than in a match, and no
// button is ever quietly dead.
//
// The button that asked shows that the ad is on its way (adWait.ts), and a rewarded one that never
// played is said in a line over the page (pageToast.ts, D657): closed by the player it needs no word.
//
// An ad with no answer is given up after a while (adFlight.ts, D600): the way on is open, and a bonus
// that comes of it later is still paid.

import type { LevelTag } from '../platform/types';
import { AdFlight } from './adFlight';
import { AdTelemetry, type RewardPlacement } from './adTelemetry';
import { adWait } from './adWait';
import { hasBrief, type MatchKind } from './campaignUi';
import { $ } from './dom';
import type { Game } from './game';
import { HeadStart, headStartSecs, keyOf } from './headStart';
import { T } from './i18n';
import { InterPace } from './interPace';
import type { MetaAd } from './meta/core/economy/ads';
import { pageToast } from './pageToast';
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
  /** The ad on screen: one of the pauses that silence the game. */
  private onScreen: AdFlight | null = null;
  /** The ad asked for that has not come back yet. */
  private pending: AdFlight | null = null;
  /** What to do once it is: the last thing the player asked for. */
  private queued: (() => void) | null = null;
  /** The head start, earned by a rewarded ad and spent on the next match it was earned for. */
  readonly headStart = new HeadStart();
  readonly tele: AdTelemetry;
  /** Tells the player a line, whatever screen is up. */
  say = (text: string): void => pageToast.show(text);
  /** The tag the match just over went out under (level_completed / level_failed); null: none. */
  private ended: LevelTag | null = null;

  constructor(private readonly g: Game, private readonly pace = new InterPace()) {
    this.tele = new AdTelemetry((name, data) => this.g.platform.track(name, data));
  }

  /** An ad is on screen (Game's pause reads this). */
  get paused(): boolean {
    return this.onScreen !== null;
  }
  /** The ad is not on screen after all, whatever its promise says (PauseState.wake, D185): the
   *  promise still settles the ad's own business when it comes. */
  offScreen(): void {
    this.onScreen = null;
  }
  /** An ad is on its way or on screen. */
  get busy(): boolean {
    return this.pending !== null;
  }

  /** A match came to its result, reported under `tag` (the results call this every time, also for
   *  a replay seen to its end, which is no match). */
  matchOver(tag: LevelTag | undefined): void {
    if (this.g.mode !== 'watch') this.pace.played();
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
    const why = this.passOver();
    if (why) {
      this.tele.interSkip(tag, why);
      return this.run();
    }
    this.tele.interRequest(tag);
    this.fly((onStart) => g.platform.midgame(onStart), {
      opened: () => {
        this.pace.shown();
        this.tele.interShown(tag);
      },
      over: (ok, opened) => {
        if (!ok && !(ok === null && opened)) this.tele.interSkip(tag, ok === null ? 'timeout' : 'host');
      },
    });
  }

  /** Why the game itself passes this break over; null: it asks. */
  private passOver(): 'early' | 'replay' | 'paid' | 'soon' | null {
    const g = this.g;
    if (g.mode === 'watch') return 'replay';
    if (g.mode !== 'online' && !interstitialFits(g.match)) return 'early';
    if (g.hub.adFree) return 'paid';
    return this.pace.due ? null : 'soon';
  }

  /** Act as soon as no ad is in flight, showing none. The brief's Play: tapping it while the
   *  rewarded ad is still coming used to do nothing at all; now the match starts when the ad is
   *  over, with the gold it earned. And the way into a replay, which is no break between matches. */
  whenFree(then: () => void): void {
    if (this.pending) this.queued = then;
    else then();
  }

  /** The brief's offer: a rewarded ad the player asked for; watched through, the next match of
   *  this stage starts with the head start. */
  watchForHeadStart(): void {
    adWait.mark($('boostBtn'));
    this.rewardedFor('brief', () => {
      if (this.g.state === 'brief') this.showBrief();
    });
  }

  /** The loss screen's offer: watched through, the retry starts at once with the head start (no
   *  interstitial on top); skipped or failed, the results stay as they were. A button tapped
   *  while the ad was coming wins over the retry, and the gold then waits for this match. */
  watchForRetry(): void {
    adWait.mark($('retryBoost'));
    this.rewardedFor('retry', (ok, tapped) => {
      if (ok && !tapped && this.g.state === 'result') this.g.again();
      else if (this.g.state === 'result') this.showRetry(true);
    });
  }

  /** The brief's offer, drawn for the match it is about; `opening`: the brief has just come up,
   *  so an offer on it is one exposure (a redraw while it stays up is not another). */
  showBrief(opening = false): void {
    const g = this.g, m = g.match;
    const shown = this.headStart.show(m, this.boosts, headStartSecs(m, g.save));
    if (opening && shown) this.tele.offer('brief');
  }

  /** The results' retry offer: after a loss (`lost`) in a stage or the daily played solo, where a
   *  rewarded ad can play; hidden otherwise, and once the head start for this match is already
   *  waiting. `opening` as for the brief. */
  showRetry(lost: boolean, opening = false): void {
    const g = this.g, m = g.match;
    const offer = lost && g.mode === 'solo' && hasBrief(m) && this.boosts;
    const shown = this.headStart.showRetry(m, offer, headStartSecs(m, g.save));
    if (opening && shown) this.tele.offer('retry');
  }

  /** An ad for a head start can be had: one can play, and the day has one left. */
  private get boosts(): boolean {
    return this.g.platform.rewardedReady() && this.g.hub.quota.boosts > 0;
  }

  /** The head start for `m` was earned. */
  private boosted(m: MatchKind): void {
    this.headStart.earned(m);
    this.g.hub.quota.useBoost();
    this.g.hub.persist();
  }

  /** One rewarded ad for the head start at `p`; `done(earned, tapped)` once it is over, with
   *  whether something else was tapped meanwhile (that runs right after). Asked for while an
   *  interstitial is still out (the results' Next, then the retry offer), it is what comes after
   *  that one, as any later tap is: the offer used to do nothing at all then. */
  private rewardedFor(p: RewardPlacement, done: (earned: boolean, tapped: boolean) => void): void {
    const hs = this.headStart, m = this.g.match;
    if (hs.busy || !hasBrief(m) || hs.readyFor(m) || this.g.hub.quota.boosts <= 0) return;
    if (this.pending) return void (this.queued = () => this.rewardedFor(p, done));
    hs.busy = true;
    this.play(p, undefined, (ok, tapped) => {
      hs.busy = false;
      // the bonus is recorded before whatever was tapped meanwhile runs, so a Play tapped
      // during the ad starts the match with it
      if (ok) this.boosted(m);
      done(ok, tapped);
    }, () => {
      // long after the tap: the gold waits for this match, and nothing starts by itself
      this.boosted(m);
      const { state, match } = this.g;
      if (keyOf(match) === keyOf(m) && state === (p === 'brief' ? 'brief' : 'result')) this.redraw(p);
    });
    this.redraw(p);
  }

  /** What the button of a meta placement is now: 'free' (the month card, or a platform
   *  without ads), 'ad' (one can play), or null for none: today's uses are up, or no ad can play here. */
  offer(p: MetaAd): 'free' | 'ad' | null {
    const { quota } = this.g.hub;
    if (quota.left(p) <= 0) return null;
    return quota.free(p) ? 'free' : this.g.platform.rewardedReady() ? 'ad' : null;
  }

  /** The player taps a meta placement's button: `done(earned)` once, with the use counted and
   *  whether the bonus is due (grant it there). An ad left early or failed costs no use.
   *  Tapped while another ad is out it waits for its end as every tap does, and a later tap takes
   *  its place: `done` then never comes, so nothing may be locked until it does. And an ad given up
   *  (`done(false)`) that was watched through all the same is paid then: a `done(true)` after it. */
  watch(p: MetaAd, done: (earned: boolean) => void): void {
    const how = this.offer(p), { hub } = this.g;
    if (!how) return done(false);
    const earned = (free: boolean): void => {
      hub.quota.use(p);
      hub.persist();
      hub.bus.emit('ad', { placement: p, free });
      done(true);
    };
    if (how === 'free') return earned(true);
    if (this.pending) return void (this.queued = () => this.watch(p, done));
    this.play(p, p, (ok) => (ok ? earned(false) : done(false)), () => earned(false));
  }

  /** One rewarded ad from the tap to its end; `over(ok, tapped)` runs before whatever was tapped
   *  meanwhile. `id`: the platform's placement (the head start's when left out). `late`: it was
   *  given up, `over` has said no, and it was watched through after all. */
  private play(p: RewardPlacement, id: string | undefined, over: (ok: boolean, tapped: boolean) => void, late: () => void): void {
    this.g.sound.play('tap');
    this.tele.click(p);
    adWait.start();
    this.fly((onStart) => this.g.platform.rewarded(onStart, id), {
      over: (ok, opened) => {
        adWait.end();
        this.tele.rewardedEnd(p, ok, opened);
        if (ok === null || (!ok && !opened)) this.say(T('adFailed'));
        over(ok === true, this.queued !== null);
      },
      late: () => {
        this.tele.rewardedEnd(p, true, true);
        late();
      },
    });
  }

  /** One ad of either kind, the only one asked for until its answer or its limit; then what was
   *  tapped meanwhile. One given up touches only what is still its own: the screen, if no newer ad
   *  has it, and its bonus (`late`). */
  private fly(ask: (onStart: () => void) => Promise<boolean>, on: { opened?(): void; over(ok: boolean | null, opened: boolean): void; late?(): void }): void {
    const ad: AdFlight = new AdFlight({
      opened: () => {
        on.opened?.();
        if (this.pending === ad || !this.onScreen) this.screen(ad);
      },
      over: (ok) => {
        this.pending = null;
        this.screen(this.onScreen === ad ? null : this.onScreen);
        on.over(ok, ad.shown);
        this.run();
      },
      late: (ok) => {
        if (this.onScreen === ad) this.screen(null);
        if (ok) on.late?.();
      },
    });
    this.pending = ad;
    ad.start(ask);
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

  private screen(ad: AdFlight | null): void {
    this.onScreen = ad;
    this.g.pause.refresh();
  }
}
