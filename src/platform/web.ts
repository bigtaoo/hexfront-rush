import { LaterPayments } from './laterPayments';
import type { Payments } from './payments';
import { SafeStore, type Board, type KeyValueStore, type LevelMessage, type LevelTag, type Platform, type ScoreRow, type TrackData } from './types';

export function browserStorage(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The pretend leaderboards' other players (`?lb=fake`). */
const MADE: Record<Board, readonly number[]> = {
  stars: [117, 96, 80, 61, 44, 30, 18, 9, 4],
  daily: [41, 33, 20, 12, 7, 5, 3, 2, 1],
  arena: [1894, 1760, 1655, 1542, 1430, 1318, 1205, 1104, 1010],
};

/** Plain web: local storage and no portal. With `?ads=fake` on a local host a pretend ad that
 *  lasts a second plays at every break the game asks for one, to try the pause and mute, and
 *  the rewarded offer shows, its pretend ad always watched through; with `?lb=fake` a pretend
 *  leaderboard shows, the player's own best among made-up rows; with `?pay=fake`, on the dev server
 *  alone, everything can be bought and costs nothing, and with `?pay=late` it comes by itself some
 *  seconds after the purchase. */
export class WebPlatform implements Platform {
  readonly name: string = 'web';
  storage: SafeStore = SafeStore.batched(browserStorage());
  private readonly fakeAds: boolean;
  private readonly fakeBoard: boolean;
  private readonly mine: Record<Board, number> = { stars: 0, daily: 0, arena: 0 };
  private playing = false;
  payments?: Payments;

  constructor(search = typeof location === 'undefined' ? '' : location.search, host = typeof location === 'undefined' ? '' : location.hostname) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
    const q = new URLSearchParams(search);
    this.fakeAds = local && q.get('ads') === 'fake';
    this.fakeBoard = local && q.get('lb') === 'fake';
    this.lang = q.get('lang');
    // the dev server only: a build leaves the line out, and the pretend shop's code with it
    const pay = q.get('pay');
    if (import.meta.env.DEV && local && (pay === 'fake' || pay === 'late')) {
      this.payments = new LaterPayments(async () => new (await import('./devPayments')).DevPayments(browserStorage(), pay === 'late'));
    }
  }

  /** `?lang=zh` picks the language over the browser's (to check a translation). */
  protected readonly lang: string | null;

  languages(): string[] {
    const own = this.lang ? [this.lang] : [];
    if (typeof navigator === 'undefined') return own;
    return [...own, ...(navigator.languages ?? []), navigator.language];
  }

  loaded(): void {
    this.track('game_ready');
  }
  level(_msg: LevelMessage, _tag?: LevelTag): void {}
  /** The web build sends nothing; the dev server with ?tele writes the events to the console. */
  track(name: string, data?: TrackData): void {
    if (import.meta.env.DEV && typeof location !== 'undefined' && location.search.includes('tele')) console.info('[tele]', name, JSON.stringify(data ?? {}));
  }

  gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    this.gameplay(true);
  }
  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.gameplay(false);
  }
  /** A real change of the gameplay bracket (the portal tells its host). */
  protected gameplay(_on: boolean): void {}

  async midgame(onStart: () => void): Promise<boolean> {
    if (!this.fakeAds) return false;
    onStart();
    await new Promise((r) => setTimeout(r, 1000));
    return true;
  }

  rewardedReady(): boolean {
    return this.fakeAds;
  }

  adless(): boolean {
    return !this.fakeAds;
  }

  async rewarded(onStart: () => void, _placement?: string): Promise<boolean> {
    if (!this.fakeAds) return false;
    onStart();
    await new Promise((r) => setTimeout(r, 1000));
    return true;
  }

  leaderboardReady(): boolean {
    return this.fakeBoard;
  }

  submitScore(board: Board, score: number): void {
    this.mine[board] = Math.max(this.mine[board], score);
  }

  async topScores(board: Board): Promise<ScoreRow[]> {
    if (!this.fakeBoard) return [];
    const made = MADE[board].map((score, i) => ({ name: `Player ${i + 1}`, score }));
    const all = [...made, { name: 'You', score: this.mine[board] }].sort((a, b) => b.score - a.score);
    return all.map((r, i) => ({ rank: i + 1, ...r }));
  }

  /** The plain web keeps no months; the pretend board's month is its whole list. */
  async monthScores(board: Board): Promise<ScoreRow[] | null> {
    return this.fakeBoard ? this.topScores(board) : null;
  }

  playerName(): string | null {
    return null;
  }

  onHostMute(_listener: (muted: boolean) => void): void {}
  onHostPause(_listener: (paused: boolean) => void): void {}
  dropHostPause(): void {}
  /** The browser's storage is shared as it is. */
  stored(key: string): string | null | Promise<string | null> {
    return this.storage.getItem(key);
  }
  flush(): void {
    this.storage.flush();
  }
  onStoreFault(listener: (kind: 'save_fail' | 'store_held', detail: string) => void): void {
    this.storage.onFail((detail) => listener('save_fail', detail));
  }
}
