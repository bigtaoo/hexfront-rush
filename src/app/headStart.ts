// The rewarded ad (Playgama 2.2.x): asked for by the player alone, labelled as an ad, a bonus only
// (the stage is won without it) and good for one attempt: the next match of that stage starts with
// HEAD_START_GOLD more gold, and the offer comes back for the attempt after. Offered in two places:
// on the brief before a stage or the daily challenge, and on the results after losing one, where
// it is the retry itself ("watch an ad, retry with the gold"): the retry skips the brief, and a
// player who just lost is the one who needs the help. Granted only once the ad was watched
// through (Platform.rewarded resolves true, Bridge's `rewarded` state); a skipped or failed ad
// gives nothing. The gold goes into the match's config, so a replay of it plays the same.
//
// The button says what the gold is worth in the match's own terms: the seconds of castle income
// it equals at the player's income on that map (18 s at the standard income).
//
// What was earned is kept for the one match it was earned on and nothing else. Looking at another
// stage's brief, going back to the map, even playing something else first: none of them touch it.
// It used to be dropped the moment the brief was shown for any other match, so a player who
// watched the ad and then glanced at the next stage had paid attention for nothing. Each match
// keeps its own: gold earned on two stages' briefs waits for both.

import { TICK_RATE } from '../sim/fixed';
import { BUILD } from '../sim/rules';
import { sideSetup, type ConfigInput } from '../sim/setup';
import { matchConfig, type MatchKind } from './campaignUi';
import { $ } from './dom';
import { T } from '../shared/i18n';
import type { Save } from './save';

export const HEAD_START_GOLD = 60;

/** How many seconds of castle income HEAD_START_GOLD is at an income of `income` percent (the
 *  castle pays BUILD.base.income every incomeEvery ticks, scaled by the side's income): 18 at 100. */
export function castleSecs(income = 100): number {
  const base = BUILD.base, perSec = (base.income! * income) / 100 / (base.incomeEvery! / TICK_RATE);
  return Math.round(HEAD_START_GOLD / perSec);
}

/** castleSecs at the player's own income on `m`'s map (the daily's twist may raise it). */
export const headStartSecs = (m: MatchKind, save: Save): number =>
  castleSecs(sideSetup(matchConfig(m, save, 0).blue).income);

/** A match's identity, free of property order: stage 4, hard stage 4 and day 20331 are three
 *  different matches, and the same stage asked for twice is one. */
export const keyOf = (m: MatchKind): string => {
  switch (m.kind) {
    case 'stage': return `s${m.id}${m.hard ? 'h' : ''}`;
    case 'daily': return `d${m.day}`;
    case 'arena': return 'a';
    case 'exped': return `e${m.step}`;
    case 'elite': return `x${m.id}`;
    default: return 'q';
  }
};

export class HeadStart {
  /** The matches a bonus is waiting for. */
  private readonly earnedFor = new Set<string>();
  /** A rewarded ad is on its way or on screen: the offers stay up, but cannot be tapped. */
  busy = false;

  /** A bonus is waiting for this match. */
  readyFor(m: MatchKind): boolean {
    return this.earnedFor.has(keyOf(m));
  }

  /** Shows the brief's offer for `m`: hidden where no rewarded ad can play, "ready" once earned.
   *  Whether an offer is on screen: one to tap, not the "ready" mark of gold already waiting nor
   *  a button held while an ad is out. */
  show(m: MatchKind, ready: boolean, secs = castleSecs()): boolean {
    const on = this.readyFor(m);
    const btn = $<HTMLButtonElement>('boostBtn');
    btn.classList.toggle('hidden', !ready && !on);
    btn.disabled = on || this.busy;
    btn.classList.toggle('on', on);
    btn.querySelector('span')!.textContent = T(on ? 'headStartOn' : 'headStart', { n: HEAD_START_GOLD, s: secs });
    return ready && !on && !this.busy;
  }

  /** Shows the loss screen's retry offer (`offer`: the match was lost and a rewarded ad can play);
   *  hidden once the head start for this match is already waiting. Whether it is on screen to tap. */
  showRetry(m: MatchKind, offer: boolean, secs = castleSecs()): boolean {
    const shown = offer && !this.readyFor(m);
    const btn = $<HTMLButtonElement>('retryBoost');
    btn.classList.toggle('hidden', !shown);
    btn.disabled = this.busy;
    btn.querySelector('span')!.textContent = T('retryBoost', { n: HEAD_START_GOLD, s: secs });
    return shown && !this.busy;
  }

  earned(m: MatchKind): void {
    this.earnedFor.add(keyOf(m));
  }

  /** Spends the bonus on this match's config if it was earned for it. */
  apply(m: MatchKind, config: ConfigInput): void {
    if (!this.earnedFor.delete(keyOf(m))) return;
    config.blue = { ...config.blue, gold: sideSetup(config.blue).gold + HEAD_START_GOLD };
  }
}
