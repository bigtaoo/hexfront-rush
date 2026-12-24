// An ad the platform never answers for (D600): it is given up after a while, the way on is open and
// the buttons work again; and what comes of it later is paid once and disturbs nothing.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AD_PLAY_MS, AD_START_MS } from '../platform/playgama/bridge';
import type { TrackData } from '../platform/types';
import { installDom } from '../test/domFakes';
import { metaRig } from '../test/metaRig';
import type { FakeEl } from '../test/fakes/fakeEl';
import { AD_OPEN_LIMIT_MS, AD_SHOW_LIMIT_MS } from './adFlight';
import { Ads } from './ads';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';
import { INTER_GAP_MS, InterPace } from './interPace';
import { ASK_AGAIN_MS } from './meta/rewards/FlipPanel';
import { freshSave } from './save';

/** One ad asked of the platform: it opens and ends when the test says so, or never. */
interface Asked {
  what: string;
  open(): void;
  end(ok: boolean): Promise<void>;
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function rig(match: MatchKind = { kind: 'stage', id: 4 }) {
  const log: string[] = [], asked: Asked[] = [], sent: [string, TrackData][] = [];
  const ask = (what: string, onStart: () => void): Promise<boolean> => new Promise((res) => {
    asked.push({ what, open: onStart, end: (ok) => (res(ok), settle()) });
  });
  const m = metaRig({ level: 5 });
  const g = {
    match, mode: 'solo', save: freshSave(), state: 'result', hub: m.hub,
    /** What the pause was told last. */
    silent: false,
    sound: { play: () => undefined },
    pause: { refresh: () => void (g.silent = ads.paused) },
    again: () => log.push('again'),
    platform: {
      midgame: (onStart: () => void) => ask('midgame', onStart),
      rewarded: (onStart: () => void, p?: string) => ask(p ?? 'head_start', onStart),
      rewardedReady: () => true,
      track: (name: string, data: TrackData = {}) => void sent.push([name, data]),
    },
  };
  // every break may ask here: the pace is adRules.test.ts's, as is what is said
  let t = 0;
  const ads: Ads = new Ads(g as unknown as Game, new InterPace(() => (t += INTER_GAP_MS)));
  ads.say = () => undefined;
  const wait = async (ms: number): Promise<void> => {
    vi.advanceTimersByTime(ms);
    await settle();
  };
  return { g, ads, log, asked, sent, wait, m };
}

let retry: FakeEl, boost: FakeEl;
beforeEach(() => {
  vi.useFakeTimers();
  const dom = installDom('boostBtn', 'retryBoost');
  retry = dom.get('retryBoost')!;
  boost = dom.get('boostBtn')!;
});
afterEach(() => void vi.useRealTimers());

describe('the limits', () => {
  it('are past the platform\'s own, which so always answers first, and before a button may ask again', () => {
    expect(AD_OPEN_LIMIT_MS).toBeGreaterThan(AD_START_MS);
    expect(AD_SHOW_LIMIT_MS).toBeGreaterThan(AD_PLAY_MS);
    expect(AD_OPEN_LIMIT_MS).toBeLessThan(ASK_AGAIN_MS);
  });
});

describe('an interstitial with no answer', () => {
  it('that never opens lets the player go on, once', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('next'));
    await r.wait(AD_START_MS);
    expect([r.log, r.ads.busy]).toEqual([[], true]);
    await r.wait(AD_OPEN_LIMIT_MS - AD_START_MS);
    expect([r.log, r.ads.busy, r.ads.paused]).toEqual([['next'], false, false]);
    expect(r.sent.at(-1)).toEqual(['ad_inter_skip', { world: 'campaign', level: expect.any(String), why: 'timeout' }]);
    // the answer after all: nothing runs again, and what was tapped since waits for its own ad
    r.ads.afterAd(() => r.log.push('menu'));
    await r.asked[0]!.end(true);
    expect([r.log, r.ads.busy, r.asked.length]).toEqual([['next'], true, 2]);
    await r.asked[1]!.end(true);
    expect([r.log, r.ads.busy]).toEqual([['next', 'menu'], false]);
    await r.wait(AD_SHOW_LIMIT_MS * 2);
    expect(r.log).toEqual(['next', 'menu']);
  });

  it('that opened may play as long as an ad can, and is then taken off', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('next'));
    await r.wait(AD_START_MS - 1);
    r.asked[0]!.open();
    await r.wait(AD_PLAY_MS);
    expect([r.log, r.g.silent]).toEqual([[], true]);
    await r.wait(AD_SHOW_LIMIT_MS - AD_PLAY_MS);
    expect([r.log, r.g.silent, r.ads.busy]).toEqual([['next'], false, false]);
  });

  it('that opens after it was given up silences the game while it is there, and no longer', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('next'));
    await r.wait(AD_OPEN_LIMIT_MS);
    r.asked[0]!.open();
    expect([r.g.silent, r.ads.busy]).toEqual([true, false]);
    await r.asked[0]!.end(true);
    expect(r.g.silent).toBe(false);
    // nor does another that is refused meanwhile end it
    r.ads.afterAd(() => undefined);
    await r.wait(AD_OPEN_LIMIT_MS);
    r.asked[1]!.open();
    r.ads.afterAd(() => r.log.push('menu'));
    await r.asked[2]!.end(false);
    expect([r.g.silent, r.log]).toEqual([true, ['next', 'menu']]);
    await r.asked[1]!.end(true);
    expect(r.g.silent).toBe(false);
    // and with no end to it either
    r.ads.afterAd(() => undefined);
    await r.wait(AD_OPEN_LIMIT_MS);
    r.asked[3]!.open();
    await r.wait(AD_SHOW_LIMIT_MS);
    expect(r.g.silent).toBe(false);
  });

  it('is no longer what is on screen once a newer ad is', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('next'));
    await r.wait(AD_OPEN_LIMIT_MS);
    r.ads.afterAd(() => r.log.push('menu'));
    r.asked[1]!.open();
    r.asked[0]!.open(); // late, under the newer one
    await r.asked[0]!.end(true);
    expect([r.g.silent, r.ads.paused, r.ads.busy, r.log]).toEqual([true, true, true, ['next']]);
    await r.asked[1]!.end(true);
    expect([r.g.silent, r.log]).toEqual([false, ['next', 'menu']]);
  });
});

describe('a rewarded ad with no answer', () => {
  it('gives the button back, and pays a late answer once', async () => {
    const r = rig(), got: boolean[] = [], said = r.m.hear('ad');
    r.ads.watch('free_pull', (ok) => void got.push(ok));
    await r.wait(AD_OPEN_LIMIT_MS);
    expect([got, r.ads.busy, r.ads.offer('free_pull')]).toEqual([[false], false, 'ad']);
    expect(r.sent.at(-1)).toEqual(['ad_rewarded_fail', { placement: 'free_pull', why: 'timeout' }]);
    await r.asked[0]!.end(true);
    await r.wait(AD_SHOW_LIMIT_MS * 2);
    expect([got, said, r.ads.offer('free_pull')]).toEqual([[false, true], [{ placement: 'free_pull', free: false }], null]);
  });

  it('a late no changes nothing', async () => {
    const r = rig(), got: boolean[] = [];
    r.ads.watch('free_pull', (ok) => void got.push(ok));
    await r.wait(AD_OPEN_LIMIT_MS);
    const sent = r.sent.length;
    await r.asked[0]!.end(false);
    expect([got, r.sent.length]).toEqual([[false], sent]);
  });

  it('a late yes leaves the ad that came after it alone', async () => {
    const r = rig(), got: string[] = [];
    r.ads.watch('free_pull', (ok) => void got.push(`pull ${ok}`));
    await r.wait(AD_OPEN_LIMIT_MS);
    r.ads.watch('idle_rush', (ok) => void got.push(`rush ${ok}`));
    r.asked[1]!.open();
    r.ads.whenFree(() => got.push('tapped'));
    await r.asked[0]!.end(true);
    expect([got, r.ads.busy, r.g.silent]).toEqual([['pull false', 'pull true'], true, true]);
    await r.asked[1]!.end(true);
    expect(got).toEqual(['pull false', 'pull true', 'rush true', 'tapped']);
  });

  it('the brief\'s: Play tapped meanwhile starts without the gold, which then waits for the next', async () => {
    const r = rig();
    r.g.state = 'brief';
    r.ads.watchForHeadStart();
    expect(boost.disabled).toBe(true);
    let gold: boolean | null = null;
    r.ads.whenFree(() => (gold = r.ads.headStart.readyFor(r.g.match)));
    await r.wait(AD_OPEN_LIMIT_MS);
    expect([gold, boost.disabled]).toEqual([false, false]);
    r.g.state = 'match';
    await r.asked[0]!.end(true);
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(true);
  });

  it('the retry\'s: a late yes keeps the gold, and starts no match under the player\'s hands', async () => {
    const r = rig();
    r.ads.showRetry(true);
    r.ads.watchForRetry();
    await r.wait(AD_OPEN_LIMIT_MS);
    expect([retry.disabled, r.log]).toEqual([false, []]);
    await r.asked[0]!.end(true);
    expect([r.ads.headStart.readyFor(r.g.match), r.log]).toEqual([true, []]);
    expect(retry.hidden).toBe(true); // the gold waits: nothing more to offer
  });

  it('a platform that throws is one that says no', async () => {
    const r = rig();
    r.g.platform.midgame = () => {
      throw new Error('down');
    };
    r.ads.afterAd(() => r.log.push('next'));
    await settle();
    expect([r.log, r.ads.busy]).toEqual([['next'], false]);
  });
});
