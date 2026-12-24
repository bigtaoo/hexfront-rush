// What the game itself decides about its ads: an ad that did not play is said (D657), how often a
// break asks for an interstitial (D658), and how many head starts a day has (D659).

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackData } from '../platform/types';
import { installDom } from '../test/domFakes';
import type { FakeEl } from '../test/fakes/fakeEl';
import { DAY, metaRig } from '../test/metaRig';
import { Ads } from './ads';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';
import { T } from './i18n';
import { INTER_GAP_MS, INTER_MATCHES, InterPace } from './interPace';
import { HEAD_STARTS } from './meta/core/adQuota';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function rig(o: { match?: MatchKind; level?: number } = {}) {
  const sent: [string, TrackData][] = [], said: string[] = [], log: string[] = [];
  /** How the next ads end: whether they open, and whether they are watched through. */
  const ends = { opens: true, ok: true };
  const answer = (what: string, onStart: () => void): Promise<boolean> => {
    log.push(what);
    if (ends.opens) onStart();
    return Promise.resolve(ends.ok);
  };
  const m = metaRig({ level: o.level ?? 5 }), clock = { at: 1_000_000 };
  const g = {
    match: o.match ?? ({ kind: 'stage', id: 4 } as MatchKind), mode: 'solo', save: m.save, state: 'brief', hub: m.hub,
    sound: { play: () => undefined },
    pause: { refresh: () => undefined },
    again: () => log.push('again'),
    platform: {
      midgame: (onStart: () => void) => answer('midgame', onStart),
      rewarded: (onStart: () => void, p?: string) => answer(p ?? 'head_start', onStart),
      rewardedReady: () => true,
      track: (name: string, data: TrackData = {}) => void sent.push([name, data]),
    },
  };
  const ads = new Ads(g as unknown as Game, new InterPace(() => clock.at));
  ads.say = (text) => void said.push(text);
  /** A match comes to its end and the player leaves the results. */
  const leave = async (matches = 1): Promise<void> => {
    for (let i = 0; i < matches; i++) ads.matchOver(undefined);
    ads.afterAd(() => log.push('next'));
    await settle();
  };
  /** Why the last break showed none; undefined: it asked. */
  const why = () => sent.at(-1)?.[1].why;
  return { g, m, ads, sent, said, log, ends, clock, leave, why, count: (what: string) => log.filter((l) => l === what).length };
}

let boost: FakeEl, retry: FakeEl;
beforeEach(() => {
  const dom = installDom('boostBtn', 'retryBoost');
  boost = dom.get('boostBtn')!;
  retry = dom.get('retryBoost')!;
});

describe('an ad that did not play', () => {
  it('is said, wherever it was asked for; one the player closed is not', async () => {
    const r = rig();
    Object.assign(r.ends, { opens: false, ok: false });
    r.ads.watchForHeadStart();
    await settle();
    expect(r.said).toEqual([T('adFailed')]);
    r.ads.watch('flip_all', () => undefined);
    await settle();
    expect(r.said).toHaveLength(2);
    r.ends.opens = true;
    r.ads.watch('flip_all', () => undefined);
    await settle();
    r.ends.ok = true;
    r.ads.watch('flip_all', () => undefined);
    await settle();
    expect(r.said).toHaveLength(2);
  });

  it('is said when the platform never answers', async () => {
    vi.useFakeTimers();
    try {
      const r = rig();
      r.g.platform.rewarded = () => new Promise(() => undefined);
      r.ads.watchForHeadStart();
      expect(boost.getAttribute('aria-busy')).toBe('true');
      await vi.advanceTimersByTimeAsync(20_000);
      expect([r.said, boost.getAttribute('aria-busy')]).toEqual([[T('adFailed')], null]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('an interstitial that did not play is nobody\'s loss: nothing is said', async () => {
    const r = rig();
    Object.assign(r.ends, { opens: false, ok: false });
    await r.leave();
    expect([r.said, r.log]).toEqual([[], ['midgame', 'next']]);
  });
});

describe('the interstitial\'s own pace', () => {
  it('asks at the first break, then after two more matches or three minutes, whichever is first', async () => {
    expect([INTER_MATCHES, INTER_GAP_MS]).toEqual([2, 180_000]);
    const r = rig();
    await r.leave();
    expect(r.count('midgame')).toBe(1);
    await r.leave();
    expect([r.count('midgame'), r.why(), r.count('next')]).toEqual([1, 'soon', 2]);
    await r.leave();
    expect(r.count('midgame')).toBe(2);
    r.clock.at += INTER_GAP_MS - 1;
    await r.leave();
    expect(r.count('midgame')).toBe(2);
    r.clock.at += 1;
    await r.leave(0);
    expect(r.count('midgame')).toBe(3);
  });

  it('counts from one that was shown: one the host held back is asked for again at the next break', async () => {
    const r = rig();
    Object.assign(r.ends, { opens: false, ok: false });
    await r.leave();
    await r.leave();
    expect(r.count('midgame')).toBe(2);
  });

  it('leaves a replay without one, and a replay seen is no match', async () => {
    const r = rig();
    await r.leave();
    r.clock.at += INTER_GAP_MS;
    r.g.mode = 'watch';
    await r.leave(3);
    expect([r.count('midgame'), r.why(), r.count('next')]).toEqual([1, 'replay', 2]);
    r.clock.at -= INTER_GAP_MS;
    r.g.mode = 'solo';
    await r.leave();
    expect([r.count('midgame'), r.why()]).toEqual([1, 'soon']);
  });
});

describe('the head start\'s ads', () => {
  it('are six a day, the brief\'s and the retry\'s together, saved as they are earned', async () => {
    const r = rig();
    for (let i = 0; i < HEAD_STARTS; i++) {
      r.g.match = { kind: 'stage', id: 4 + i };
      const last = i === HEAD_STARTS - 1;
      r.g.state = i % 2 ? 'result' : 'brief';
      if (i % 2) r.ads.watchForRetry();
      else r.ads.watchForHeadStart();
      await settle();
      expect(r.m.writes, String(last)).toBeGreaterThan(i);
    }
    expect(r.count('head_start')).toBe(6);
    // the gold already earned is still said to wait; another match has no offer
    r.ads.showBrief(true);
    r.g.match = { kind: 'stage', id: 20 };
    r.ads.showBrief(true);
    r.ads.showRetry(true, true);
    expect([boost.hidden, retry.hidden, r.sent.some(([n]) => n === 'ad_rewarded_offer')]).toEqual([true, true, false]);
    r.ads.watchForHeadStart();
    await settle();
    expect(r.count('head_start')).toBe(6);
    r.m.at += DAY;
    r.ads.showBrief();
    r.ads.showRetry(true);
    expect([boost.hidden, retry.hidden]).toEqual([false, false]);
  });

  it('one left early or that failed costs none', async () => {
    const r = rig();
    r.ends.ok = false;
    r.ads.watchForHeadStart();
    await settle();
    expect(r.m.hub.quota.boosts).toBe(HEAD_STARTS);
  });

  it('are counted with the meta game off as well', async () => {
    const r = rig({ level: 0 });
    r.ads.watchForHeadStart();
    await settle();
    expect(r.m.hub.quota.boosts).toBe(HEAD_STARTS - 1);
  });
});
