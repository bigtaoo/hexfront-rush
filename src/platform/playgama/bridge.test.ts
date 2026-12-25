import { describe, expect, it } from 'vitest';
import { GAME_VERSION } from '../../shared/version';
import { AD_PLAY_MS, AD_START_MS, BOARD_WAIT_MS, MAX_NAME, PlaygamaBridge } from './bridge';
import { fakeBridge, handTimers, noWait } from './testBridge';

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

  it('waits for either list only so long: one that never comes is an empty board, or no month (D656)', async () => {
    const f = fakeBridge({ board: 'in_game' }), waits: number[] = [];
    f.global.bridge!.leaderboards!.getEntries = () => new Promise(() => {});
    const b = new PlaygamaBridge(f.global, (ms) => (waits.push(ms), ms === BOARD_WAIT_MS ? Promise.resolve() : noWait()));
    await b.init();
    waits.length = 0;
    expect(await b.entries('campaign_stars')).toEqual([]);
    expect(await b.monthEntries('arena_rating')).toBeNull();
    expect(waits).toEqual([BOARD_WAIT_MS, BOARD_WAIT_MS]);
  });

  it('cuts a name to MAX_NAME characters before the filter goes through it, never through the middle of one (D656)', async () => {
    const long = 'a'.repeat(MAX_NAME - 1) + '\u{1F600}' + 'b'.repeat(100_000), entries = [{ rank: 1, name: long, score: 9 }, { rank: 2, name: 'x'.repeat(MAX_NAME) + 'shit', score: 8 }];
    const f = fakeBridge({ board: 'in_game', entries }), b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    expect((await b.entries('campaign_stars')).map((r) => r.name)).toEqual(['a'.repeat(MAX_NAME - 1) + '\u{1F600}', 'x'.repeat(MAX_NAME)]);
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
