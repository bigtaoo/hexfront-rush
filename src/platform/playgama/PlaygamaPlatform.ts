// Playgama: the browser host plus the Bridge SDK for saves, ads, the platform's pause and sound
// switches and the lifecycle messages (after Potion Siege's PlaygamaPlatform.ts). Built with
// `create()`, which waits (bounded) for Bridge and reads the save through it first. Without Bridge
// (local preview, adblocker) everything falls back to WebPlatform but the save: that stays in
// memory for the session, never in localStorage (Playgama 3.2.1: saves go through Bridge alone).

import type { Board, LevelMessage, LevelTag, Platform, ScoreRow, TrackData } from '../types';
import { SafeStore } from '../types';
import { WebPlatform } from '../web';
import { LEADERBOARDS, PlaygamaBridge } from './bridge';
import { BridgePayments } from './bridgePayments';
import { BridgeStore } from './bridgeStore';

/** Bridge's stand-ins for a page that is no portal: a developer's own preview and the QA tool. */
const TEST_PLATFORMS = new Set(['mock', 'qa_tool']);

export class PlaygamaPlatform extends WebPlatform implements Platform {
  /** 'web' on a test platform, so a preview never counts as a Playgama player. */
  override readonly name: string;
  /** game_ready has gone out; until then a gameplayStart only waits for it. */
  private ready = false;
  private startWaiting = false;
  private playingNow = false;
  private hostPaused = false;
  /** The host's purchase window is up: silent and paused, as under its pause. */
  private paying = false;
  private soundOff = false;
  private muteListener: ((muted: boolean) => void) | null = null;
  private pauseListener: ((paused: boolean) => void) | null = null;

  private constructor(
    private readonly bridge: PlaygamaBridge,
    private readonly saves: BridgeStore | null,
    doc: Document,
    win: Window,
  ) {
    super();
    const id = bridge.platformId();
    this.name = id && !TEST_PLATFORMS.has(id) ? 'playgama' : 'web';
    this.storage = new SafeStore(saves);
    // the platform's pause (an overlay, the tab hidden) silences and pauses the game, and the save
    // goes to Bridge at once: a page on its way out may get no next tick. Shown again it sends once
    // more what the host refused (bridgeStore.ts)
    bridge.onPause((paused) => {
      this.hostPaused = paused;
      this.pause();
    });
    bridge.onMute((off) => {
      this.soundOff = off;
      this.mute();
    });
    const flush = () => saves?.flush();
    doc.addEventListener('visibilitychange', flush);
    win.addEventListener('pagehide', flush);
    // `?pay=fake` on a local host stays the pretend one (web.ts)
    if (saves && !this.payments) {
      const paid = new BridgePayments({
        api: () => bridge.payments(),
        wait: bridge.wait,
        saved: () => saves.confirm(),
        stored: (key) => saves.fresh(key),
        window: (open) => {
          this.paying = open;
          this.pause();
        },
      });
      this.payments = paid;
      win.addEventListener('online', () => void paid.recheck());
    }
  }

  /** Bridge up, then the save read; `inited` runs between the two (the game's code may come in while
   *  the read is on its way: main.playgama.ts). */
  static async create(keys: string[], bridge = new PlaygamaBridge(), doc: Document = document, win: Window = window, inited?: () => void): Promise<PlaygamaPlatform> {
    const ok = await bridge.init();
    inited?.();
    const saves = ok ? await BridgeStore.create(bridge, keys) : null;
    console.info(`[hexfront] Playgama Bridge: ${ok ? `${bridge.platformId()}/${bridge.version() ?? '?'}` : 'unavailable'}, save: ${saves ? 'bridge' : 'this session only'}`);
    return new PlaygamaPlatform(bridge, saves, doc, win);
  }

  /** With Bridge up, its language alone (Playgama 3.4.2: never the browser's), English when it
   *  names none; `?lang=` still wins on a test platform, to check a translation in the QA tool.
   *  Without Bridge (a local preview) the browser's, as on the web. */
  override languages(): string[] {
    if (!this.bridge.platformId()) return super.languages();
    const own = this.name === 'web' && this.lang ? [this.lang] : [];
    return [...own, this.bridge.language() ?? 'en'];
  }

  override loaded(): void {
    if (this.ready) return;
    this.ready = true;
    this.bridge.send('game_ready');
    if (this.startWaiting) {
      this.startWaiting = false;
      this.gameplayStart();
    }
  }

  loadingProgress(percent: number): void {
    if (!this.ready) this.bridge.progress(percent);
  }

  override level(msg: LevelMessage, tag?: LevelTag): void {
    this.bridge.send(msg, tag ? { world: tag.world, level: tag.level } : undefined);
  }

  override track(name: string, data?: TrackData): void {
    this.bridge.track(name, data);
  }

  // only real changes reach the platform, and a start never goes out before game_ready
  override gameplayStart(): void {
    if (!this.ready) return void (this.startWaiting = true);
    if (this.playingNow) return;
    this.playingNow = true;
    this.bridge.send('gameplay_started');
  }

  override gameplayStop(): void {
    this.startWaiting = false;
    if (!this.playingNow) return;
    this.playingNow = false;
    this.bridge.send('gameplay_stopped');
  }

  /** Asked for at the breaks the game picked, at its own pace; Bridge keeps an interval as well (its
   *  config's minimumDelayBetweenInterstitial) and fails a call that comes too early. */
  override midgame(onStart: () => void): Promise<boolean> {
    return this.bridge.interstitial(onStart);
  }

  override rewardedReady(): boolean {
    return this.bridge.rewardedSupported() && !this.bridge.hasAdblock();
  }

  override adless(): boolean {
    return this.bridge.rewardedNone();
  }

  /** The player's own ask. */
  override rewarded(onStart: () => void, placement?: string): Promise<boolean> {
    return this.bridge.rewarded(onStart, placement);
  }

  override onStoreFault(listener: (kind: 'save_fail' | 'store_held', detail: string) => void): void {
    super.onStoreFault(listener);
    this.saves?.onHeld((detail) => listener('store_held', detail));
  }

  saveSettled(): boolean {
    return !this.saves?.held;
  }

  override leaderboardReady(): boolean {
    return this.bridge.leaderboardShown();
  }

  override submitScore(board: Board, score: number): void {
    if (score > 0) this.bridge.setScore(LEADERBOARDS[board], score);
  }

  override topScores(board: Board): Promise<ScoreRow[]> {
    return this.bridge.entries(LEADERBOARDS[board]);
  }

  override monthScores(board: Board): Promise<ScoreRow[] | null> {
    return this.bridge.monthEntries(LEADERBOARDS[board]);
  }

  override playerName(): string | null {
    return this.bridge.playerName();
  }

  /** An adblocker stops the ads the platform would play. */
  adBlocked(): boolean {
    return this.bridge.isReady() && this.bridge.hasAdblock();
  }

  /** The platform's sound switch, its pause and its purchase window all silence the game. */
  override onHostMute(listener: (muted: boolean) => void): void {
    this.muteListener = listener;
    this.mute();
  }

  override onHostPause(listener: (paused: boolean) => void): void {
    this.pauseListener = listener;
  }

  override dropHostPause(): void {
    if (!this.hostPaused && !this.paying) return;
    this.hostPaused = this.paying = false;
    this.mute();
  }

  override flush(): void {
    this.saves?.flush();
  }

  /** Past the cache, which is this tab's own; nothing while the host has not answered at all. */
  override stored(key: string): string | null | Promise<string | null> {
    return this.saves && !this.saves.held ? this.saves.fresh(key) : null;
  }

  onLateSave(listener: () => void): void {
    this.saves?.onLate(listener);
  }

  adoptLateSave(): boolean {
    return this.saves?.adoptLate() ?? false;
  }

  /** The platform's pause or its purchase window came or went. */
  private pause(): void {
    const paused = this.hostPaused || this.paying;
    this.mute();
    if (paused) this.saves?.flush();
    try {
      this.pauseListener?.(paused);
    } catch {
      /* the game's problem, never Bridge's */
    }
  }

  private mute(): void {
    try {
      this.muteListener?.(this.soundOff || this.hostPaused || this.paying);
    } catch {
      /* the game's problem, never Bridge's */
    }
  }
}
