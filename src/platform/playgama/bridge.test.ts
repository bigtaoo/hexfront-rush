import { describe, expect, it } from 'vitest';
import { GAME_VERSION } from '../../app/version';
import { AD_PLAY_MS, AD_START_MS, PlaygamaBridge, STORAGE_WAIT_MS, type Timers } from './bridge';
import { BridgeStore, REREADS } from './bridgeStore';
import { fakeBridge } from './testBridge';

/** Timers a test moves by hand. */
function handTimers(): Timers & { advance(ms: number): void } {
  let now = 0;
  let next = 1;
  const due = new Map<number, { at: number; fn: () => void }>();
  return {
    set: (fn, ms) => {
      const id = next++;
      due.set(id, { at: now + ms, fn });
      return id;
    },
    clear: (t) => void due.delete(t as number),
    now: () => now,
    advance(ms) {
      now += ms;
      for (const [id, d] of [...due]) {
        if (d.at > now) continue;
        due.delete(id);
        d.fn();
      }
    },
  };
}

const noWait = () => new Promise<void>(() => {});

describe('PlaygamaBridge', () => {
  it('is a no-op without the script', async () => {
    const b = new PlaygamaBridge({}, noWait);
    expect(await b.init()).toBe(false);
    b.send('game_ready');
    expect(await b.load(['k'])).toEqual(new Map());
    expect(await b.interstitial()).toBe(false);
    expect(b.platformId()).toBeNull();
  });

  it('names the game’s version to the SDK before initialize() (D349)', async () => {
    const seen: (string | undefined)[] = [];
    const sdk: { gameVersion?: string; initialize: () => Promise<void> } = { initialize: async () => void seen.push(sdk.gameVersion) };
    await new PlaygamaBridge({ bridge: sdk }, () => new Promise(() => {})).init();
    expect(seen).toEqual([GAME_VERSION]);
  });

  it('gives up an initialize() that never answers', async () => {
    const b = new PlaygamaBridge({ bridge: { initialize: () => new Promise(() => {}) } }, () => Promise.resolve());
    expect(await b.init()).toBe(false);
  });

  it('reads the platform, language, sound and pause, and saves through storage', async () => {
    const f = fakeBridge({ id: 'playgama', language: 'de', audio: false, stored: { a: 'x', b: { n: 1 } } });
    const b = new PlaygamaBridge(f.global, noWait);
    expect(await b.init()).toBe(true);
    expect(b.platformId()).toBe('playgama');
    expect(b.language()).toBe('de');
    const muted: boolean[] = [];
    b.onMute((m) => muted.push(m));
    f.emit('audio_state_changed', true);
    expect(muted).toEqual([true, false]);
    const paused: boolean[] = [];
    b.onPause((p) => paused.push(p));
    f.emit('pause_state_changed', true);
    expect(paused).toEqual([true]);
    const got = (await b.load(['a', 'b', 'c']))!;
    expect(got.get('a')).toBe('x');
    expect(got.get('b')).toBe('{"n":1}');
    expect(got.has('c')).toBe(false);
    b.send('game_ready');
    expect(f.messages).toEqual(['game_ready']);
  });

  it('shows an interstitial and resolves on its end', async () => {
    const f = fakeBridge();
    const t = handTimers();
    const b = new PlaygamaBridge(f.global, noWait, t);
    await b.init();
    let started = 0;
    const done = b.interstitial(() => started++);
    expect(f.shown).toBe(1);
    f.emit('interstitial_state_changed', 'opened');
    expect(started).toBe(1);
    f.emit('interstitial_state_changed', 'closed');
    expect(await done).toBe(true);
  });

  it('grants a rewarded ad only once the platform says rewarded, never on a bare close', async () => {
    const f = fakeBridge();
    const b = new PlaygamaBridge(f.global, noWait, handTimers());
    await b.init();
    expect(b.rewardedSupported()).toBe(true);
    const skipped = b.rewarded();
    f.emit('rewarded_state_changed', 'opened');
    f.emit('rewarded_state_changed', 'closed');
    expect(await skipped).toBe(false);
    const watched = b.rewarded();
    f.emit('rewarded_state_changed', 'opened');
    f.emit('rewarded_state_changed', 'rewarded');
    f.emit('rewarded_state_changed', 'closed');
    expect(await watched).toBe(true);
    expect(f.rewards).toBe(2);
    // an interstitial's states never answer a rewarded ad
    const inter = b.interstitial();
    f.emit('interstitial_state_changed', 'closed');
    await inter;
    const third = b.rewarded();
    f.emit('rewarded_state_changed', 'opened');
    f.emit('interstitial_state_changed', 'closed');
    f.emit('rewarded_state_changed', 'rewarded');
    f.emit('rewarded_state_changed', 'closed');
    expect(await third).toBe(true);
  });

  it('uses the leaderboard only where Bridge runs it in the game, and reads its rows defensively', async () => {
    const off = fakeBridge();
    const b0 = new PlaygamaBridge(off.global, noWait);
    await b0.init();
    expect(b0.leaderboardShown()).toBe(false);
    b0.setScore('campaign_stars', 5);
    expect(off.scores).toEqual([]);
    expect(await b0.entries('campaign_stars')).toEqual([]);
    const f = fakeBridge({
      board: 'in_game',
      entries: [{ rank: 2, name: 'B', score: 7 }, { rank: 1, name: 'A', score: 9 }, { name: 'bad', score: 'x' }, { score: 3 }],
    });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    expect(b.leaderboardShown()).toBe(true);
    b.setScore('campaign_stars', 12);
    await Promise.resolve();
    expect(f.scores).toEqual([['campaign_stars', 12]]);
    expect(await b.entries('campaign_stars')).toEqual([
      { rank: 1, name: 'A', score: 9 },
      { rank: 2, name: 'B', score: 7 },
      { rank: 3, name: '', score: 3 },
    ]);
  });

  it('gives the rows of either list without a name that swears', async () => {
    const entries = ['Sh1t_Lord', 'Mira', '傻 逼'].map((name, i) => ({ rank: i + 1, name, score: 9 - i })), f = fakeBridge({ board: 'in_game', entries, month: entries });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    for (const rows of [await b.entries('arena_rating'), await b.monthEntries('arena_rating')]) expect(rows?.map((r) => r.name)).toEqual(['', 'Mira', '']);
  });

  it('gives up an ad that never opens, and opens none over a given-up one until it ends', async () => {
    const f = fakeBridge();
    const t = handTimers();
    const b = new PlaygamaBridge(f.global, noWait, t);
    await b.init();
    const first = b.interstitial();
    t.advance(AD_START_MS);
    expect(await first).toBe(false);
    expect(await b.interstitial()).toBe(false);
    expect(f.shown).toBe(1);
    // its late end frees the slot
    f.emit('interstitial_state_changed', 'closed');
    const third = b.interstitial();
    expect(f.shown).toBe(2);
    f.emit('interstitial_state_changed', 'failed');
    expect(await third).toBe(false);
  });

  // The SDK's show() may answer with a rejected promise rather than a throw (a placement it has
  // no fill for, a platform that refuses at once). That rejection used to go nowhere: the page got
  // an unhandled rejection, the ad sat there for the whole AD_START_MS, and the give-up that
  // followed shut every later ad out for five minutes -- so the brief's head start, the one ad the
  // player asks for himself, went dead with it.
  it('takes a refused ad as a failure, at once, and lets the next one through', async () => {
    const f = fakeBridge({ refuse: true });
    const t = handTimers();
    const b = new PlaygamaBridge(f.global, noWait, t);
    await b.init();
    let started = 0;
    expect(await b.rewarded(() => started++)).toBe(false);
    expect(started).toBe(0);
    expect(f.rewards).toBe(1);
    // nothing was given up, so no stray window: the player's next tap asks for its own ad
    expect(await b.rewarded()).toBe(false);
    expect(f.rewards).toBe(2);
    // and the interstitial after the match is not shut out either
    expect(await b.interstitial()).toBe(false);
    expect(f.shown).toBe(1);
  });

  it('keeps an ad that did open, whatever show() answers afterwards', async () => {
    const f = fakeBridge({ refuse: true });
    const t = handTimers();
    const b = new PlaygamaBridge(f.global, noWait, t);
    await b.init();
    // it is on screen before show()'s answer comes back: the reward it then earns is still the
    // player's, and the ad is not ended under him by a late rejection
    const p = b.rewarded();
    f.emit('rewarded_state_changed', 'opened');
    await Promise.resolve();
    f.emit('rewarded_state_changed', 'rewarded');
    f.emit('rewarded_state_changed', 'closed');
    expect(await p).toBe(true);
  });

  it('gives up an ad that opened but never closes', async () => {
    const f = fakeBridge();
    const t = handTimers();
    const b = new PlaygamaBridge(f.global, noWait, t);
    await b.init();
    const p = b.interstitial();
    f.emit('interstitial_state_changed', 'opened');
    t.advance(AD_PLAY_MS);
    expect(await p).toBe(true);
    // it may still be on screen: none opens over it until AD_PLAY_MS more went by
    expect(await b.interstitial()).toBe(false);
    expect(f.shown).toBe(1);
    t.advance(AD_PLAY_MS);
    void b.interstitial();
    expect(f.shown).toBe(2);
  });

  it('passes the loading progress on, clamped to whole percent', async () => {
    const f = fakeBridge();
    const seen: number[] = [];
    f.global.bridge!.setGameLoadingProgress = (p) => void seen.push(p);
    const b = new PlaygamaBridge(f.global, noWait);
    b.progress(50); // before init: no SDK yet, nothing goes out
    await b.init();
    b.progress(12.6);
    b.progress(140);
    b.progress(-3);
    expect(seen).toEqual([13, 100, 0]);
  });
});

/** A bridge whose storage.get answers only when the test says so; `wait` fires on `timeout()`. */
async function slowStore(stored: Record<string, string> = {}) {
  const f = fakeBridge({ stored });
  let answer: (v: unknown) => void = () => {};
  let fail: (e: unknown) => void = () => {};
  let reads = 0;
  f.global.bridge!.storage!.get = () =>
    new Promise((res, rej) => {
      reads++;
      answer = res;
      fail = rej;
    });
  let fire: () => void = () => {};
  const waits: number[] = [];
  const wait = (ms: number) => {
    waits.push(ms);
    return ms === STORAGE_WAIT_MS ? new Promise<void>((r) => (fire = r)) : new Promise<void>(() => {});
  };
  const b = new PlaygamaBridge(f.global, wait);
  await b.init();
  return {
    f,
    b,
    waits,
    reads: () => reads,
    timeout: () => fire(),
    answer: (keys: string[]) => answer(keys.map((k) => stored[k] ?? null)),
    fail: () => fail(new Error('storage down')),
  };
}
const ticks = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('BridgeStore', () => {
  it('batches writes into one save, and writes at once while hidden', async () => {
    const f = fakeBridge({ stored: { s: 'old' } });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    const later: (() => void)[] = [];
    let hidden = false;
    const s = await BridgeStore.create(b, ['s'], (fn) => later.push(fn), () => hidden);
    expect(s.getItem('s')).toBe('old');
    s.setItem('s', '1');
    s.setItem('t', '2');
    expect(s.getItem('s')).toBe('1');
    expect(later.length).toBe(1);
    later[0]!();
    await Promise.resolve();
    expect(f.saved).toEqual([[['s', 't'], ['1', '2']]]);
    hidden = true;
    s.setItem('s', '3');
    await Promise.resolve();
    expect(f.saved.length).toBe(2);
  });

  it('gives up a read that never answers, and then writes nothing over what the platform may hold', async () => {
    const t = await slowStore({ s: 'cloud' });
    const later: (() => void)[] = [];
    const made = BridgeStore.create(t.b, ['s'], (fn) => later.push(fn), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await made;
    expect(t.waits).toContain(STORAGE_WAIT_MS);
    expect(s.held).toBe(true);
    expect(s.getItem('s')).toBeNull();
    s.setItem('s', 'fresh');
    expect(s.getItem('s')).toBe('fresh');
    for (const fn of later) fn();
    s.flush();
    // the read comes in after all, with the player's save: it stays theirs
    t.answer(['s']);
    await ticks();
    s.setItem('s', 'fresher');
    s.flush();
    expect(t.f.saved).toEqual([]);
    expect(s.held).toBe(true);
  });

  it('lets the held writes go once a late read shows the platform holds nothing', async () => {
    const t = await slowStore();
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    s.setItem('s', 'a');
    s.setItem('t', 'b');
    expect(t.f.saved).toEqual([]);
    t.answer(['s', 't']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s', 't'], ['a', 'b']]]);
    s.setItem('s', 'c');
    expect(t.f.saved.length).toBe(2);
  });

  it('holds the writes when the read fails, before or after the wait', async () => {
    const early = await slowStore();
    const a0 = BridgeStore.create(early.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    early.fail();
    const a = await a0;
    expect(a.held).toBe(true);
    a.setItem('s', 'x');
    expect(early.f.saved).toEqual([]);

    const late = await slowStore();
    const b0 = BridgeStore.create(late.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    late.timeout();
    const b = await b0;
    late.fail();
    await ticks();
    b.setItem('s', 'y');
    expect(b.held).toBe(true);
    expect(late.f.saved).toEqual([]);
  });

  it('reads an answer that is not the array asked for as unknown', async () => {
    const f = fakeBridge();
    f.global.bridge!.storage!.get = async () => ({ s: 'x' });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    expect(await b.load(['s'])).toBeNull();
    const s = await BridgeStore.create(b, ['s'], (fn) => fn(), () => false, () => {});
    s.setItem('s', '1');
    expect(f.saved).toEqual([]);
  });

  it('reads again after a failed read, and lets the writes go once that shows nothing is stored', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.fail();
    const s = await s0;
    s.setItem('s', 'a');
    expect(retries.length).toBe(1);
    // the second read fails past the wait as well
    retries[0]!();
    await ticks();
    t.timeout();
    await ticks();
    t.fail();
    await ticks();
    expect(retries.length).toBe(2);
    expect(t.f.saved).toEqual([]);
    retries[1]!();
    await ticks();
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s'], ['a']]]);
  });

  it('stops reading again after REREADS tries, and never reads again after a read found a save', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.fail();
    const s = await s0;
    for (let i = 0; i < REREADS; i++) {
      retries[i]!();
      await ticks();
      t.fail();
      await ticks();
    }
    expect(retries.length).toBe(REREADS);
    expect(s.held).toBe(true);

    const u = await slowStore({ s: 'cloud' });
    const more: (() => void)[] = [];
    const v0 = BridgeStore.create(u.b, ['s'], (fn) => fn(), () => false, (fn) => more.push(fn));
    await ticks();
    u.timeout();
    const v = await v0;
    // the game has read its (empty) save by the time the late answer brings the stored one
    expect(v.getItem('s')).toBeNull();
    u.answer(['s']);
    await ticks();
    expect(more.length).toBe(1);
    more[0]!();
    await ticks();
    expect(u.reads()).toBe(1);
    v.setItem('s', 'fresh');
    expect(v.held).toBe(true);
    expect(u.f.saved).toEqual([]);
  });

  it('tells the game of a save that answers after it has read, and hands it over in place of the session', async () => {
    const t = await slowStore({ s: 'cloud', o: 'opt' });
    const s0 = BridgeStore.create(t.b, ['s', 'o'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    let told = 0;
    s.onLate(() => told++);
    expect(s.adoptLate()).toBe(false); // nothing has come yet
    expect(s.getItem('s')).toBeNull();
    s.setItem('s', 'fresh');
    t.answer(['s', 'o']);
    await ticks();
    expect(told).toBe(1);
    // it waits: nothing of the session goes over it, and the session still reads its own
    expect(s.held).toBe(true);
    expect(s.getItem('s')).toBe('fresh');
    expect(t.f.saved).toEqual([]);
    // a listener that comes after the answer is told at once
    let toldLate = 0;
    s.onLate(() => toldLate++);
    expect(toldLate).toBe(1);
    // taken: the cache is the stored save, and the writes go again
    expect(s.adoptLate()).toBe(true);
    expect(s.held).toBe(false);
    expect(s.getItem('s')).toBe('cloud');
    expect(s.getItem('o')).toBe('opt');
    s.setItem('s', 'cloud+1');
    expect(t.f.saved).toEqual([[['s'], ['cloud+1']]]);
    expect(s.adoptLate()).toBe(false); // once
  });

  it('takes a save that answers past the wait but before the game has read it, as if it came in time', async () => {
    const t = await slowStore({ s: 'cloud' });
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    expect(s.held).toBe(true);
    // boot's code is still on its way: nothing has read the cache yet
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(s.getItem('s')).toBe('cloud');
    s.setItem('s', 'cloud+1');
    expect(t.f.saved).toEqual([[['s'], ['cloud+1']]]);
  });

  it('reads again after a read that never answers, and takes what the next read finds', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.timeout();
    const s = await s0;
    s.getItem('s');
    s.setItem('s', 'a');
    // the first read hangs for good; a second is asked for all the same
    expect(retries.length).toBe(1);
    retries[0]!();
    await ticks();
    expect(t.reads()).toBe(2);
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s'], ['a']]]);
  });
});
