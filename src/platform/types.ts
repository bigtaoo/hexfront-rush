// What the game needs from the page it runs in: plain web (web.ts) or Playgama's portal
// (playgama/PlaygamaPlatform.ts). After Potion Siege's platform/types.ts, cut to what a
// one-screen match game uses: storage, the language, the lifecycle messages, the gameplay
// brackets, an interstitial at the natural breaks the game picks (how often is the host's call),
// an opt-in rewarded ad, the leaderboards, and the host's pause and sound switches.

import type { Payments } from './payments';

/** A key/value store that behaves like localStorage. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** One leaderboard row as the game shows it. */
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
}

/** The game's leaderboards: total campaign stars, daily challenges won (one a day at most), and
 *  the arena's rating (read by the month: monthScores). */
export type Board = 'stars' | 'daily' | 'arena';

/** Bridge's level messages (the game reports each match's start and end). */
export type LevelMessage = 'level_started' | 'level_completed' | 'level_failed';

/** Where a match is, sent with its level messages (Bridge's `{ world, level }` options): the
 *  mode or campaign as the world ('campaign', 'hard', 'daily', 'quick', 'online'), the stage. */
export interface LevelTag {
  world: string;
  level: string;
}

/** A custom event's data: flat, short values, never anything that names or traces a player. */
export type TrackData = Record<string, string | number | boolean>;

export interface Platform {
  /** Short id for the console line, e.g. 'web' or 'playgama'. */
  readonly name: string;
  storage: KeyValueStore;
  /** Preferred languages, most preferred first. */
  languages(): string[];
  /** The game finished loading and can be played (Bridge's game_ready). */
  loaded(): void;
  /** How far loading got, 0 to 100, for the host's own loading screen (Bridge's
   *  setGameLoadingProgress); hosts without one leave it out. */
  loadingProgress?(percent: number): void;
  level(msg: LevelMessage, tag?: LevelTag): void;
  /** One custom analytics event (Bridge's analytics.send): a bounded snake_case name, the
   *  variable part in `data` (app/telemetry.ts). */
  track(name: string, data?: TrackData): void;
  /** Gameplay brackets; repeats are dropped, so only real changes reach the host. */
  gameplayStart(): void;
  gameplayStop(): void;
  /** One interstitial at a natural break the game picked: `onStart` runs when it is on screen
   *  (pause and mute there). How often one is shown is the host's call alone (Playgama's Bridge
   *  keeps minimumDelayBetweenInterstitial; Required steps 7 forbids a cooldown of our own): a
   *  call that comes too early is skipped. Resolves true once one was on screen and is over,
   *  false when none was shown. */
  midgame(onStart: () => void): Promise<boolean>;
  /** Whether a rewarded ad can be offered (the player asks for it; the game shows its button only then). */
  rewardedReady(): boolean;
  /** The platform has no rewarded ads and will have none on this visit. Never said of an adblocker, nor
   *  before the platform has answered: rewardedReady is false then as well. */
  adless?(): boolean;
  /** One rewarded ad the player asked for: `onStart` runs when it is on screen (pause and mute
   *  there). Resolves true only when it was watched through: grant the bonus then, never else.
   *  `placement` is the host's own name for the spot; left out, the head start's. */
  rewarded(onStart: () => void, placement?: string): Promise<boolean>;
  /** Whether the leaderboards can be shown (their buttons show only then). */
  leaderboardReady(): boolean;
  /** The player's score on a board (the best one counts); 0 sends nothing. */
  submitScore(board: Board, score: number): void;
  /** A board's rows, best first; empty when it cannot be read. */
  topScores(board: Board): Promise<ScoreRow[]>;
  /** A board's rows of this calendar month (UTC), best first. Null when this host cannot say (it
   *  keeps no months, or did not answer); empty when it can and nobody is on it yet. A player is
   *  on a month's list only once they sent a score in it: send it again in each new month. */
  monthScores(board: Board): Promise<ScoreRow[] | null>;
  /** The name the player has on the boards; null where the host does not say. For the game's own
   *  use on this page: it never goes into an event (TrackData). */
  playerName(): string | null;
  /** Called with the host's mute state now and whenever it changes. */
  onHostMute(listener: (muted: boolean) => void): void;
  /** Called whenever the host pauses (true) or resumes (false) the game. */
  onHostPause(listener: (paused: boolean) => void): void;
  /** The host's pause outlived what it was for (a press reached the game: app/pauseState.ts wake):
   *  its silence goes with it, until the host pauses again. */
  dropHostPause(): void;
  /** Buying for real money; hosts without it leave it out, and no paid entry shows (payments.ts). */
  readonly payments?: Payments;
  /** Whether the save is the player's for certain: false while the host's storage has not answered
   *  (what is given then may be lost). Hosts that always know leave it out. */
  saveSettled?(): boolean;
  /** What storage holds under `key` now, written by whichever tab of the player's; null when it holds
   *  nothing or does not say (app/otherTab.ts). */
  stored(key: string): string | null | Promise<string | null>;
  /** Sends any batched save at once (the page may be on its way out). */
  flush(): void;
  /** Called once the host's save answered after the game had already started on an empty one
   *  (playgama/bridgeStore.ts); hosts whose storage answers at once leave it out. */
  onLateSave?(listener: () => void): void;
  /** That save takes the place of the session's in `storage` (read the save again after); false
   *  when there is none. */
  adoptLateSave?(): boolean;
  /** Called whenever a write did not reach the disk (`save_fail`) or the host keeps refusing it
   *  (`store_held`), with the key and the reason, and for one from before it listened. */
  onStoreFault?(listener: (kind: 'save_fail' | 'store_held', detail: string) => void): void;
}

/** How SafeStore gathers the writes of one task into one. */
export interface Batching {
  /** Runs `fn` once the present task is over and before the next (queueMicrotask). */
  later: (fn: () => void) => void;
  /** Whether the page is hidden: every write goes at once then, as in playgama/bridgeStore.ts. */
  hidden: () => boolean;
}

/** Storage that never throws: falls back to memory when the real one does, says so (onFail), and
 *  tries again with every write and flush.
 *
 *  With `batch` the writes of one task go to the real one together, right after that task (D636): a
 *  match's end saves many times over. A microtask runs before anything else can, a throw or a reload
 *  included, so nothing outlives the page that the disk lacks. Only over storage that answers at
 *  once: the host's own store must have a write in hand when a purchase asks it whether all is saved
 *  (playgama/bridgeStore.ts confirm), and it batches by itself. */
export class SafeStore implements KeyValueStore {
  private readonly memory = new Map<string, string>();
  /** The keys whose value waits for the end of the task. */
  private readonly waiting = new Set<string>();
  /** The keys whose last write failed, each with what the real store held then. */
  private readonly failed = new Map<string, string | null>();
  private queued = false;
  private listener: ((detail: string) => void) | null = null;
  /** The last failure nobody was there to hear of. */
  private unheard: string | null = null;

  constructor(private readonly inner: KeyValueStore | null, private readonly batch: Batching | null = null) {}

  /** Over the browser's storage. The microtask is wrapped: browsers refuse it as a method. */
  static batched(inner: KeyValueStore | null): SafeStore {
    return new SafeStore(inner, {
      later: (fn) => queueMicrotask(fn),
      hidden: () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
    });
  }

  /** Called with the key and the reason whenever a write fails (now, if one already has). */
  onFail(listener: (detail: string) => void): void {
    this.listener = listener;
    if (this.unheard !== null) this.tell(this.unheard);
    this.unheard = null;
  }

  getItem(key: string): string | null {
    const mine = this.memory.get(key) ?? null;
    if (this.waiting.has(key)) return mine;
    const there = this.peek(key);
    // what could not be written is still this session's own, unless another tab has written since
    if (this.failed.has(key) && there === this.failed.get(key)) return mine;
    return there ?? mine;
  }

  setItem(key: string, value: string): void {
    this.memory.set(key, value);
    if (!this.batch) return this.write(key);
    this.waiting.add(key);
    if (this.batch.hidden()) return this.flush();
    if (this.queued) return;
    this.queued = true;
    this.batch.later(() => {
      this.queued = false;
      for (const k of [...this.waiting]) this.write(k);
    });
  }

  /** Writes what waits now, and once more what failed, unless another tab has written since. */
  flush(): void {
    for (const [key, held] of [...this.failed]) {
      if (this.peek(key) === held) this.waiting.add(key);
    }
    for (const key of [...this.waiting]) this.write(key);
  }

  private peek(key: string): string | null {
    try {
      const v = this.inner?.getItem(key);
      return typeof v === 'string' ? v : null;
    } catch {
      return null;
    }
  }

  private write(key: string): void {
    this.waiting.delete(key);
    let why = 'no storage';
    try {
      if (this.inner) {
        this.inner.setItem(key, this.memory.get(key)!);
        this.failed.delete(key);
        return;
      }
    } catch (err) {
      why = err instanceof Error ? err.name : String(err);
    }
    this.failed.set(key, this.peek(key));
    this.tell(`${key}: ${why}`);
  }

  private tell(detail: string): void {
    if (!this.listener) return void (this.unheard = detail);
    try {
      this.listener(detail);
    } catch (err) {
      console.error('SafeStore', err);
    }
  }
}
