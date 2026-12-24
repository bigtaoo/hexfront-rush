import { describe, expect, it, vi } from 'vitest';
import { PlaygamaBridge } from './bridge';
import { PlaygamaPlatform } from './PlaygamaPlatform';
import { fakeBridge } from './testBridge';

const noWait = () => new Promise<void>(() => {});

/** Just enough of document and window: listeners a test can fire. */
function page() {
  const on = new Map<string, (() => void)[]>();
  const target = {
    visibilityState: 'visible',
    addEventListener: (ev: string, fn: () => void) => void on.set(ev, [...(on.get(ev) ?? []), fn]),
  };
  return { doc: target as unknown as Document, win: target as unknown as Window, fire: (ev: string) => on.get(ev)?.forEach((f) => f()), target };
}

async function platform(opts: Parameters<typeof fakeBridge>[0] = {}) {
  const f = fakeBridge(opts);
  const p = page();
  const pg = await PlaygamaPlatform.create(['save'], new PlaygamaBridge(f.global, noWait), p.doc, p.win);
  return { f, p, pg };
}

describe('PlaygamaPlatform', () => {
  it('counts a test platform as web', async () => {
    expect((await platform({ id: 'mock' })).pg.name).toBe('web');
    expect((await platform({ id: 'playgama' })).pg.name).toBe('playgama');
  });

  it("takes the language from Bridge alone, English when it names none", async () => {
    expect((await platform({ language: 'ru' })).pg.languages()).toEqual(['ru']);
    expect((await platform({})).pg.languages()).toEqual(['en']);
  });

  it("says the player's name on the host's boards, null when it has none", async () => {
    expect((await platform({ name: 'Mira' })).pg.playerName()).toBe('Mira');
    for (const name of [null, undefined, '']) expect((await platform({ name })).pg.playerName()).toBeNull();
    // without Bridge there is no host to know one
    const p = page();
    expect((await PlaygamaPlatform.create(['save'], new PlaygamaBridge({}, async () => {}), p.doc, p.win)).playerName()).toBeNull();
  });

  it('asks for a rewarded ad under its own placement, the head start when none is named', async () => {
    const { f, pg } = await platform();
    for (const p of ['flip_all', undefined]) {
      const ad = pg.rewarded(() => undefined, p);
      f.emit('rewarded_state_changed', 'opened');
      f.emit('rewarded_state_changed', 'closed');
      await ad;
    }
    expect(f.placements).toEqual(['flip_all', 'head_start']);
  });

  it('is without ads only where Bridge says so: not under an adblocker, nor before it has answered (D660)', async () => {
    const none = await platform({ rewarded: false }), blocked = await platform({ adblock: true }), plain = await platform();
    expect([none, blocked, plain].map((x) => [x.pg.adless(), x.pg.rewardedReady()])).toEqual([[true, false], [false, false], [false, true]]);
    const p = page();
    const silent = await PlaygamaPlatform.create(['save'], new PlaygamaBridge({}, async () => {}), p.doc, p.win);
    expect([silent.adless(), silent.rewardedReady()]).toEqual([false, false]);
  });

  it('holds gameplay_started until game_ready and drops repeats', async () => {
    const { f, pg } = await platform();
    pg.gameplayStart();
    expect(f.messages).toEqual([]);
    pg.loaded();
    pg.gameplayStart();
    pg.gameplayStop();
    pg.gameplayStop();
    pg.level('level_completed');
    expect(f.messages).toEqual(['game_ready', 'gameplay_started', 'gameplay_stopped', 'level_completed']);
  });

  it('reports loading progress to Bridge until game_ready, and not after it', async () => {
    const f = fakeBridge();
    const seen: number[] = [];
    f.global.bridge!.setGameLoadingProgress = (n) => void seen.push(n);
    const p = page();
    const pg = await PlaygamaPlatform.create(['save'], new PlaygamaBridge(f.global, noWait), p.doc, p.win);
    pg.loadingProgress(40);
    pg.loadingProgress(100);
    pg.loaded();
    pg.loadingProgress(70); // a later wait for art inside the game: the host's screen is gone
    await Promise.resolve();
    expect(seen).toEqual([40, 100]);
  });

  it('sends a level message with its world and level, and a custom event through analytics', async () => {
    const { f, pg } = await platform();
    pg.level('level_started', { world: 'campaign', level: '3' });
    pg.level('level_failed');
    pg.track('match_end', { outcome: 'lost', duration_sec: 95 });
    await Promise.resolve();
    expect(f.messages).toEqual(['level_started', 'level_failed']);
    expect(f.options).toEqual({ 0: { world: 'campaign', level: '3' } });
    expect(f.events).toEqual([['match_end', { outcome: 'lost', duration_sec: 95 }]]);
  });

  it('reads the save through Bridge and flushes it when the page hides', async () => {
    const { f, p, pg } = await platform({ stored: { save: '{"wins":3}' } });
    expect(pg.storage.getItem('save')).toBe('{"wins":3}');
    pg.storage.setItem('save', '{"wins":4}');
    p.target.visibilityState = 'hidden';
    p.fire('visibilitychange');
    await Promise.resolve();
    expect(f.saved.at(-1)).toEqual([['save'], ['{"wins":4}']]);
  });

  it('keeps the save in memory, never in localStorage, when Bridge does not come up', async () => {
    const local = new Map<string, string>([['save', '{"wins":1}']]);
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => void local.set(k, v) } });
    try {
      const p = page();
      const pg = await PlaygamaPlatform.create(['save'], new PlaygamaBridge({}, noWait), p.doc, p.win);
      expect(pg.storage.getItem('save')).toBeNull();
      pg.storage.setItem('save', '{"wins":5}');
      expect(pg.storage.getItem('save')).toBe('{"wins":5}');
      expect(local.get('save')).toBe('{"wins":1}');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('mutes for the host sound switch and its pause, and passes the pause on', async () => {
    const { f, pg } = await platform();
    const muted: boolean[] = [];
    const paused: boolean[] = [];
    pg.onHostMute((m) => muted.push(m));
    pg.onHostPause((x) => paused.push(x));
    f.emit('pause_state_changed', true);
    f.emit('pause_state_changed', false);
    f.emit('audio_state_changed', false);
    expect(muted).toEqual([false, true, false, true]);
    expect(paused).toEqual([true, false]);
  });

  it('lifts the silence of a host pause the game dropped as stale, until the host pauses again', async () => {
    const { f, pg } = await platform();
    const muted: boolean[] = [];
    pg.onHostMute((m) => muted.push(m));
    pg.dropHostPause();
    f.emit('pause_state_changed', true);
    pg.dropHostPause();
    pg.dropHostPause();
    f.emit('pause_state_changed', false);
    f.emit('pause_state_changed', true);
    expect(muted).toEqual([false, true, false, false, true]);
  });

  it("asks Bridge for an interstitial each time it is told to: the pace is the game's (interPace.ts)", async () => {
    const { f, pg } = await platform();
    let on = 0;
    const first = pg.midgame(() => on++);
    expect(f.shown).toBe(1);
    f.emit('interstitial_state_changed', 'opened');
    f.emit('interstitial_state_changed', 'closed');
    expect(await first).toBe(true);
    expect(on).toBe(1);
    // straight after one: still asked for; Bridge's own interval refuses it, and the game goes on
    const second = pg.midgame(() => on++);
    expect(f.shown).toBe(2);
    f.emit('interstitial_state_changed', 'failed');
    expect(await second).toBe(false);
    expect(on).toBe(1);
  });

  it('sends each board to its own tag, and no empty score', async () => {
    const { f, pg } = await platform({ board: 'in_game' });
    pg.submitScore('stars', 14);
    pg.submitScore('daily', 3);
    pg.submitScore('daily', 0);
    await Promise.resolve();
    expect(f.scores).toEqual([['campaign_stars', 14], ['daily_wins', 3]]);
  });
});
