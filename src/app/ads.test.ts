// ads.ts: what happens to a tap that lands while an ad is still on its way, the head start a
// rewarded ad pays for arriving in time for a Play tapped during it, which breaks get an
// interstitial at all, the loss screen's "watch an ad, retry with the gold", and what each of
// them reports.

import { beforeEach, describe, expect, it } from 'vitest';
import { Ads, interstitialFits, NO_AD_STAGES } from './ads';
import type { Game } from './game';
import type { MatchKind } from './campaignUi';
import { freshSave } from './save';
import type { TrackData } from '../platform/types';
import { installDom } from '../test/domFakes';
import { metaRig } from '../test/metaRig';
import type { MetaHub } from './meta/core/metaHub';
import type { FakeEl } from '../test/fakes/fakeEl';

/** A promise the test resolves by hand, standing in for an ad that is still loading. */
function deferred<T>(): { p: Promise<T>; settle: (v: T) => void } {
  let settle!: (v: T) => void;
  const p = new Promise<T>((res) => {
    settle = res;
  });
  return { p, settle };
}

/** Let every `.then` chained in the code under test run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function rig(match: MatchKind = { kind: 'stage', id: 4 }) {
  const log: string[] = [];
  const sent: [string, TrackData][] = [];
  let mid = deferred<boolean>();
  let rew = deferred<boolean>();
  /** Whether the ad comes on screen (onStart) before it ends. */
  let opens = true;
  const g = {
    match,
    mode: 'solo' as string,
    save: freshSave(),
    state: 'result' as string,
    pauses: 0,
    sound: { play: (c: string) => log.push(`sound:${c}`) },
    hub: metaRig({ level: 0 }).hub as Partial<MetaHub>,
    pause: { refresh: () => void g.pauses++ },
    again: () => log.push('again'),
    platform: {
      midgame: (onStart: () => void): Promise<boolean> => {
        log.push('midgame');
        if (opens) onStart();
        return mid.p;
      },
      rewarded: (onStart: () => void, placement?: string): Promise<boolean> => {
        log.push(placement ? `rewarded:${placement}` : 'rewarded');
        if (opens) onStart();
        return rew.p;
      },
      rewardedReady: () => true,
      track: (name: string, data: TrackData = {}): void => void sent.push([name, data]),
    },
  };
  const ads = new Ads(g as unknown as Game);
  ads.say = () => undefined; // adRules.test.ts
  return {
    g,
    ads,
    log,
    sent,
    /** The names of the events sent so far. */
    names: () => sent.map(([n]) => n),
    noOpen() {
      opens = false;
    },
    /** The ad on screen comes to an end (`shown`: whether the host showed one at all). */
    async endMid(shown = true) {
      mid.settle(shown);
      mid = deferred<boolean>();
      await settle();
    },
    async endRewarded(ok: boolean) {
      rew.settle(ok);
      rew = deferred<boolean>();
      await settle();
    },
  };
}

let retry: FakeEl;
beforeEach(() => {
  retry = installDom('boostBtn', 'retryBoost').get('retryBoost')!;
});

describe('a tap during an ad', () => {
  it('is the one that acts: the last ask wins', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('again'));
    expect(r.log).toEqual(['midgame']);
    // the panel under the ad is live: the player changes their mind
    r.ads.afterAd(() => r.log.push('menu'));
    expect(r.log).toEqual(['midgame']); // no second ad
    await r.endMid();
    expect(r.log).toEqual(['midgame', 'menu']);
  });

  it('still gets through when the ad fails outright', async () => {
    const r = rig();
    r.g.platform.midgame = () => Promise.reject(new Error('no fill'));
    r.ads.afterAd(() => r.log.push('next'));
    await settle();
    expect(r.log).toEqual(['next']);
    expect(r.ads.busy).toBe(false);
  });

  it('leaves the game paused only while the ad is on screen', async () => {
    const r = rig();
    r.ads.afterAd(() => {});
    expect(r.ads.paused).toBe(true);
    expect(r.g.pauses).toBe(1);
    await r.endMid();
    expect(r.ads.paused).toBe(false);
    expect(r.g.pauses).toBe(2);
  });
});

describe('which breaks get an interstitial', () => {
  it('none after the tutorial and the first stages, every one after that', () => {
    expect(NO_AD_STAGES).toBe(2);
    expect(interstitialFits({ kind: 'stage', id: 0 })).toBe(false);
    expect(interstitialFits({ kind: 'stage', id: 1 })).toBe(false);
    expect(interstitialFits({ kind: 'stage', id: 2 })).toBe(true);
    // the hard campaign's first stages are late content
    expect(interstitialFits({ kind: 'stage', id: 0, hard: true })).toBe(true);
    expect(interstitialFits({ kind: 'daily', day: 20331 })).toBe(true);
    expect(interstitialFits({ kind: 'quick' })).toBe(true);
  });

  it('goes straight on after an early stage, asking the platform for nothing, and says why', () => {
    const r = rig({ kind: 'stage', id: 1 });
    r.ads.afterAd(() => r.log.push('next'));
    expect(r.log).toEqual(['next']);
    expect(r.ads.busy).toBe(false);
    expect(r.sent).toEqual([['ad_inter_skip', { world: 'campaign', level: expect.any(String), why: 'early' }]]);
  });

  it('tags the break as the match was tagged: the tutorial as the tutorial, though 1-1 is now done', () => {
    const r = rig({ kind: 'stage', id: 0 });
    r.ads.matchOver({ world: 'tutorial', level: '1-1' });
    r.ads.afterAd(() => r.log.push('next'));
    expect(r.sent).toEqual([['ad_inter_skip', { world: 'tutorial', level: '1-1', why: 'early' }]]);
    // a result with no tag (none was open) falls back to the stage's own
    r.sent.length = 0;
    r.ads.matchOver(undefined);
    r.ads.afterAd(() => r.log.push('next'));
    expect(r.sent[0]![1]).toMatchObject({ world: 'campaign', why: 'early' });
  });

  it('asks at every later break, with no cooldown of its own: the host decides how often', async () => {
    const r = rig({ kind: 'stage', id: 2 });
    for (let i = 0; i < 2; i++) {
      r.ads.afterAd(() => {});
      await r.endMid();
    }
    expect(r.log.filter((l) => l === 'midgame').length).toBe(2);
    expect(r.names()).toEqual(['ad_inter_request', 'ad_inter_shown', 'ad_inter_request', 'ad_inter_shown']);
  });

  it('asks after an online match whatever stage was last picked, and never after a replay', async () => {
    const r = rig({ kind: 'stage', id: 0 });
    r.g.mode = 'online';
    r.ads.afterAd(() => {});
    expect([r.log, r.sent[0]]).toEqual([['midgame'], ['ad_inter_request', { world: 'online', level: '0' }]]);
    await r.endMid();
    r.g.mode = 'watch';
    r.ads.afterAd(() => {});
    expect([r.log, r.sent.at(-1)]).toEqual([['midgame'], ['ad_inter_skip', { world: 'replay', level: '0', why: 'replay' }]]);
  });

  it('records a break the host held back', async () => {
    const r = rig({ kind: 'daily', day: 20331 });
    r.noOpen();
    r.ads.afterAd(() => r.log.push('next'));
    await r.endMid(false);
    expect(r.log).toEqual(['midgame', 'next']);
    expect(r.sent).toEqual([
      ['ad_inter_request', { world: 'daily', level: '0' }],
      ['ad_inter_skip', { world: 'daily', level: '0', why: 'host' }],
    ]);
  });
});

describe('the brief Play tapped while the rewarded ad is in flight', () => {
  it('waits for the ad and starts the match with what it earned', async () => {
    const r = rig();
    r.g.state = 'brief';
    r.ads.watchForHeadStart();
    expect(r.log).toEqual(['sound:tap', 'rewarded']);
    let goldAtStart = false;
    // tapped under the ad: it used to do nothing at all
    r.ads.whenFree(() => {
      goldAtStart = r.ads.headStart.readyFor(r.g.match);
      r.log.push('begin');
    });
    expect(r.log).toEqual(['sound:tap', 'rewarded']);
    await r.endRewarded(true);
    expect(r.log).toEqual(['sound:tap', 'rewarded', 'begin']);
    expect(goldAtStart).toBe(true); // the bonus was recorded before the match began
  });

  it('starts the match anyway when the ad was skipped', async () => {
    const r = rig();
    r.g.state = 'brief';
    r.ads.watchForHeadStart();
    r.ads.whenFree(() => r.log.push('begin'));
    await r.endRewarded(false);
    expect(r.log).toContain('begin');
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(false);
  });

  it('acts at once when nothing is in flight', () => {
    const r = rig();
    r.ads.whenFree(() => r.log.push('begin'));
    expect(r.log).toEqual(['begin']);
  });
});

describe('the rewarded ad itself', () => {
  it('is asked for once, however often the button is tapped', async () => {
    const r = rig();
    r.g.state = 'brief';
    r.ads.watchForHeadStart();
    r.ads.watchForHeadStart();
    expect(r.log.filter((l) => l === 'rewarded').length).toBe(1);
    await r.endRewarded(true);
  });

  it('is not offered on a quick match, which has no brief', () => {
    const r = rig({ kind: 'quick' });
    r.ads.watchForHeadStart();
    expect(r.log).toEqual([]);
  });

  it('does not start while an interstitial is still running, but comes right after it', async () => {
    const r = rig();
    r.ads.afterAd(() => r.log.push('next'));
    r.ads.watchForHeadStart();
    expect(r.log).toEqual(['midgame']);
    await r.endMid();
    // the later tap replaced what the break was to lead to, as any later tap does
    expect(r.log).toEqual(['midgame', 'sound:tap', 'rewarded']);
  });
});

describe("the loss screen's retry with the head start", () => {
  it('is offered after a solo loss in a stage or the daily, and nowhere else', () => {
    const r = rig();
    r.ads.showRetry(true);
    expect(retry.hidden).toBe(false);
    r.ads.showRetry(false); // a win
    expect(retry.hidden).toBe(true);
    r.g.mode = 'online';
    r.ads.showRetry(true);
    expect(retry.hidden).toBe(true);
    const q = rig({ kind: 'quick' });
    q.ads.showRetry(true);
    expect(retry.hidden).toBe(true);
    const d = rig({ kind: 'daily', day: 20331 });
    d.ads.showRetry(true);
    expect(retry.hidden).toBe(false);
  });

  it('is hidden where no rewarded ad can play', () => {
    const r = rig();
    r.g.platform.rewardedReady = () => false;
    r.ads.showRetry(true, true);
    expect(retry.hidden).toBe(true);
    expect(r.sent).toEqual([]); // nothing was offered
  });

  it('watched through: grants the gold once and starts the retry at once, with no interstitial', async () => {
    const r = rig();
    r.ads.showRetry(true, true);
    r.ads.watchForRetry();
    expect(retry.disabled).toBe(true); // dead while the ad is in flight
    await r.endRewarded(true);
    expect(r.log).toEqual(['sound:tap', 'rewarded', 'again']);
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(true);
    expect(r.names()).toEqual(['ad_rewarded_offer', 'ad_rewarded_click', 'ad_rewarded_reward']);
    expect(r.sent.every(([, d]) => d.placement === 'retry')).toBe(true);
  });

  it('is good for one attempt: no second ad while the gold is waiting', async () => {
    const r = rig();
    r.ads.watchForRetry();
    await r.endRewarded(true);
    r.ads.showRetry(true);
    expect(retry.hidden).toBe(true);
    r.ads.watchForRetry();
    expect(r.log.filter((l) => l === 'rewarded').length).toBe(1);
  });

  it('a second tap while the ad is coming does not ask for a second one', async () => {
    const r = rig();
    r.ads.watchForRetry();
    r.ads.watchForRetry();
    expect(r.log.filter((l) => l === 'rewarded').length).toBe(1);
    await r.endRewarded(true);
    expect(r.log.filter((l) => l === 'again').length).toBe(1);
  });

  it('closed early: no gold, no retry, and the offer stays', async () => {
    const r = rig();
    r.ads.showRetry(true, true);
    r.ads.watchForRetry();
    await r.endRewarded(false);
    expect(r.log).not.toContain('again');
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(false);
    expect(retry.hidden).toBe(false);
    expect(retry.disabled).toBe(false);
    expect(r.sent.at(-1)).toEqual(['ad_rewarded_fail', { placement: 'retry', why: 'closed' }]);
  });

  it('failed before it came on screen: no gold, and said so apart from a close', async () => {
    const r = rig();
    r.noOpen();
    r.ads.watchForRetry();
    await r.endRewarded(false);
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(false);
    expect(r.sent.at(-1)).toEqual(['ad_rewarded_fail', { placement: 'retry', why: 'failed' }]);
    expect(r.ads.paused).toBe(false);
  });

  it('a rejected ad grants nothing either', async () => {
    const r = rig();
    r.g.platform.rewarded = () => Promise.reject(new Error('no fill'));
    r.ads.watchForRetry();
    await settle();
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(false);
    expect(r.ads.busy).toBe(false);
  });

  it('a button tapped while the ad was coming wins, and the gold waits for this match', async () => {
    const r = rig();
    r.ads.watchForRetry();
    r.ads.afterAd(() => r.log.push('menu')); // Menu, tapped under the ad
    await r.endRewarded(true);
    expect(r.log).toEqual(['sound:tap', 'rewarded', 'menu']);
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(true);
  });

  it('does not start a match once the results are gone', async () => {
    const r = rig();
    r.ads.watchForRetry();
    r.g.state = 'menu';
    await r.endRewarded(true);
    expect(r.log).not.toContain('again');
  });

  it('counts an offer once per showing of the results, not per redraw', () => {
    const r = rig();
    r.ads.showRetry(true, true);
    r.ads.showRetry(true); // a redraw
    expect(r.names().filter((n) => n === 'ad_rewarded_offer').length).toBe(1);
  });
});

describe('the retry offer tapped while an interstitial is out', () => {
  it('plays the rewarded ad once the interstitial is over and retries with the gold', async () => {
    // before, the tap did nothing: the button looked alive while the interstitial was loading
    const r = rig();
    r.ads.afterAd(() => r.log.push('map'));
    r.ads.watchForRetry();
    await r.endMid();
    await r.endRewarded(true);
    expect(r.log.filter((l) => l !== 'sound:tap')).toEqual(['midgame', 'rewarded', 'again']);
    expect(r.ads.headStart.readyFor(r.g.match)).toBe(true);
  });
});

describe('the ad events', () => {
  it('carry only short fixed values: no id, no URL', async () => {
    const r = rig({ kind: 'stage', id: 2 });
    r.ads.afterAd(() => {});
    await r.endMid();
    r.ads.watchForRetry();
    await r.endRewarded(false);
    expect(r.sent.length).toBeGreaterThan(3);
    for (const [name, data] of r.sent) {
      expect(name).toMatch(/^ad_[a-z_]+$/);
      for (const v of Object.values(data)) expect(String(v)).toMatch(/^[a-z0-9-]{1,10}$/);
    }
  });

  it('a throwing analytics channel never breaks the ad', async () => {
    const r = rig({ kind: 'stage', id: 2 });
    r.g.platform.track = () => {
      throw new Error('down');
    };
    r.ads.afterAd(() => r.log.push('next'));
    await r.endMid();
    expect(r.log).toEqual(['midgame', 'next']);
  });
});

describe('the meta game\'s placements', () => {
  /** The rig with a real hub at `level`. */
  const meta = (level: number) => {
    const m = metaRig({ level }), r = rig();
    r.g.hub = m.hub;
    return { ...r, m };
  };

  it('a watched ad gives its bonus once and counts; one left early costs nothing', async () => {
    const r = meta(5), got: boolean[] = [], said = r.m.hear('ad');
    expect(r.ads.offer('free_pull')).toBe('ad');
    r.ads.watch('free_pull', (ok) => void got.push(ok));
    await r.endRewarded(false);
    expect([got, r.ads.offer('free_pull')]).toEqual([[false], 'ad']);
    r.ads.watch('free_pull', (ok) => void got.push(ok));
    await r.endRewarded(true);
    expect(r.log.filter((l) => l.startsWith('rewarded'))).toEqual(['rewarded:free_pull', 'rewarded:free_pull']);
    expect([got, r.ads.offer('free_pull'), said]).toEqual([[false, true], null, [{ placement: 'free_pull', free: false }]]);
    // today's one is used up
    r.ads.watch('free_pull', (ok) => void got.push(ok));
    expect(got).toEqual([false, true, false]);
  });

  it('the month card gives it at once, and still counts it', () => {
    const r = meta(5), got: boolean[] = [];
    r.m.save.meta.pay.card = r.m.hub.clock.dayKey + 3;
    for (let i = 0; i < 4; i++) r.ads.watch('flip_all', (ok) => void got.push(ok));
    expect(got).toEqual([true, true, true, false]);
    expect(r.log).toEqual([]);
  });

  it('there is none where no ad can play, nor with the meta game off', () => {
    const r = meta(5), off = meta(0);
    r.g.platform.rewardedReady = () => false;
    expect([r.ads.offer('idle_rush'), off.ads.offer('idle_rush')]).toEqual([null, null]);
  });

  it('no ads bought: no interstitial, and the way on is open at once', () => {
    const r = meta(5);
    r.m.save.meta.pay.noAds = true;
    r.ads.afterAd(() => r.log.push('again'));
    expect(r.log).toEqual(['again']);
    expect(r.sent[0]).toMatchObject(['ad_inter_skip', { why: 'paid' }]);
    const off = meta(0);
    off.m.save.meta.pay.noAds = true;
    off.ads.afterAd(() => undefined);
    expect(off.log).toEqual(['midgame']);
  });
});
