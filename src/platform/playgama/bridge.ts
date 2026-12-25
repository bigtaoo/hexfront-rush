// The Playgama Bridge SDK (v2, https://wiki.playgama.com/playgama/bridge-sdk), wrapped so nothing
// in the game can be broken by it (after Potion Siege's playgama/bridge.ts): the script is missing
// in local dev, under an adblocker and in tests, so every call is a no-op without it, every throw
// or rejection is swallowed, initialize() is bounded (BRIDGE_WAIT_MS), and an ad whose states stop
// coming is given up (AD_START_MS, AD_PLAY_MS). A given-up ad may still be on screen: no other
// opens over it until its own end arrives or AD_PLAY_MS went by.

import { GAME_VERSION } from '../../shared/version';
import { NameFilter } from '../names/NameFilter';
import type { ScoreRow } from '../types';

type Listener = (...args: unknown[]) => void;

interface Emitter {
  on?: (event: string, cb: Listener) => unknown;
}

/** The SDK as used here; every member optional because it is a remote script. */
export interface BridgeShape {
  /** The game's version, on every analytics event and error report Bridge sends (SDK 2.1+). */
  gameVersion?: string;
  initialize?: () => unknown;
  version?: string;
  /** The loading screen's progress, 0 to 100, between initialize() and game_ready. */
  setGameLoadingProgress?: (percent: number) => unknown;
  platform?: Emitter & {
    id?: string;
    language?: string;
    isAudioEnabled?: boolean;
    sendMessage?: (message: string, options?: Record<string, string>) => unknown;
  };
  player?: { name?: string | null };
  analytics?: {
    send?: (name: string, data?: Record<string, string | number | boolean>) => unknown;
  };
  storage?: {
    get?: (keys: string[], tryParseJson?: boolean) => unknown;
    set?: (keys: string[], values: string[]) => unknown;
  };
  advertisement?: Emitter & {
    isInterstitialSupported?: boolean;
    showInterstitial?: (placement?: string) => unknown;
    isRewardedSupported?: boolean;
    showRewarded?: (placement?: string) => unknown;
    checkAdBlock?: () => unknown;
  };
  leaderboards?: {
    type?: string;
    setScore?: (id: string, score: number) => unknown;
    getEntries?: (id: string, options?: { period?: string }) => unknown;
  };
  payments?: PaymentsShape;
}

/** Bridge's payments (api/payments in its wiki); playgama/bridgePayments.ts makes them safe. */
export interface PaymentsShape {
  isSupported?: boolean;
  getCatalog?: () => unknown;
  purchase?: (id: string) => unknown;
  getPurchases?: () => unknown;
  consumePurchase?: (id: string) => unknown;
}

export interface BridgeGlobal {
  bridge?: BridgeShape;
}

/** How long boot waits for initialize(); a blocked platform script never answers. */
export const BRIDGE_WAIT_MS = 5000;
/** An ad not on screen by then is given up as unfilled. */
export const AD_START_MS = 15_000;
/** An ad on screen that never reports its end is given up after this. */
export const AD_PLAY_MS = 300_000;
/** How long boot waits for the adblock probe; no answer counts as no adblocker. */
export const ADBLOCK_WAIT_MS = 1500;
/** How long boot waits for the save. A storage.get that never answered held the loading screen
 *  for good; past this the game starts without it (BridgeStore then keeps its writes back). */
export const STORAGE_WAIT_MS = 5000;
/** How long a leaderboard's list is waited for, of all time or of a month (D656). */
export const BOARD_WAIT_MS = 8000;
/** A name is cut to so many characters before the filter goes through it (D656): the host is the only
 *  one who says how long a stranger's name may be. */
export const MAX_NAME = 64;

type AdKind = 'interstitial' | 'rewarded';
/** The placements, as playgama-bridge-config.json names them (vite.playgama.config.js); the meta
 *  game's rewarded ones are named by their caller (app/meta/core/economy/ads.ts). */
export const PLACEMENT = { interstitial: 'match_end', rewarded: 'head_start' } as const;
/** The leaderboards' tags, in the console and in the config: total campaign stars, daily
 *  challenges won (the console's boards never reset, so the daily one counts the days won), and
 *  the arena's rating, read by the month. */
export const LEADERBOARDS = { stars: 'campaign_stars', daily: 'daily_wins', arena: 'arena_rating' } as const;

export type Wait = (ms: number) => Promise<void>;
export interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (t: unknown) => void;
  now: () => number;
}

async function settle(fn: () => unknown): Promise<unknown> {
  try {
    return await fn();
  } catch {
    return undefined;
  }
}

/** storage.get's answer by key; null when it is not the array asked for. */
function toValues(keys: string[], got: unknown): Map<string, string> | null {
  if (!Array.isArray(got)) return null;
  const out = new Map<string, string>();
  keys.forEach((key, i) => {
    const v: unknown = got[i];
    if (typeof v === 'string') out.set(key, v);
    else if (v !== null && v !== undefined) out.set(key, JSON.stringify(v));
  });
  return out;
}

/** getEntries' answer as the game's rows, best first; null when it is not a list. `clean` gives the
 *  name that may be shown (D620). */
function toRows(got: unknown, clean: (name: string) => string): ScoreRow[] | null {
  if (!Array.isArray(got)) return null;
  const rows: ScoreRow[] = [];
  for (const e of got as Record<string, unknown>[]) {
    const score = Number(e?.score);
    if (!Number.isFinite(score)) continue;
    const rank = Number(e?.rank);
    rows.push({ rank: Number.isFinite(rank) && rank > 0 ? rank : rows.length + 1, name: typeof e?.name === 'string' ? clean(e.name) : '', score });
  }
  return rows.sort((a, b) => a.rank - b.rank);
}

function guard(fn: () => void): void {
  try {
    fn();
  } catch {
    /* the game's problem, never the SDK's */
  }
}

export class PlaygamaBridge {
  private sdk: BridgeShape | null = null;
  private adblock = false;
  /** The ad waiting for its end, if any (one at a time, of either kind). */
  private inFlight: { kind: AdKind; listen: (state: unknown) => void; giveUp: () => void } | null = null;
  /** A given-up ad may still be playing until then: none opens over it. */
  private strayUntil = 0;
  private readonly subscribed = new Set<AdKind>();
  private readonly filter = new NameFilter();
  /** By whole characters: half of one would be shown as a box. */
  private readonly clean = (name: string): string => this.filter.clean(Array.from(name.slice(0, 2 * MAX_NAME)).slice(0, MAX_NAME).join(''));

  constructor(
    private readonly global: BridgeGlobal = globalThis as BridgeGlobal,
    readonly wait: Wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    private readonly timers: Timers = {
      set: (fn, ms) => setTimeout(fn, ms),
      clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
      now: () => performance.now(),
    },
  ) {}

  /** Runs initialize() and probes for an adblocker; false without the script, on a rejection
   *  or after BRIDGE_WAIT_MS. */
  async init(): Promise<boolean> {
    const sdk = this.global.bridge;
    if (!sdk || typeof sdk.initialize !== 'function') return false;
    // before initialize(): the SDK reads it as it sends, and a report sent earlier goes without one
    try {
      sdk.gameVersion = GAME_VERSION;
    } catch {
      /* a host that froze the object: its reports go unversioned */
    }
    const done = settle(async () => {
      await sdk.initialize?.();
      return true;
    });
    if ((await Promise.race([done, this.wait(BRIDGE_WAIT_MS).then(() => false)])) !== true) return false;
    this.sdk = sdk;
    const probe = settle(() => sdk.advertisement?.checkAdBlock?.());
    this.adblock = (await Promise.race([probe, this.wait(ADBLOCK_WAIT_MS).then(() => false)])) === true;
    return true;
  }

  isReady(): boolean {
    return this.sdk !== null;
  }

  hasAdblock(): boolean {
    return this.adblock;
  }

  /** The platform Bridge runs on ('playgama', 'playgama_sandbox', 'mock', ...); null without it. */
  platformId(): string | null {
    const id = this.sdk?.platform?.id;
    return typeof id === 'string' && id !== '' ? id : null;
  }

  version(): string | null {
    const v = this.sdk?.version;
    return typeof v === 'string' ? v : null;
  }

  /** The player's language as the platform reports it (ISO 639-1), null without it. */
  language(): string | null {
    const v = this.sdk?.platform?.language;
    return typeof v === 'string' && v !== '' ? v : null;
  }

  /** The player's display name on the platform; null where it names none (a guest). */
  playerName(): string | null {
    const v = this.sdk?.player?.name;
    return typeof v === 'string' && v !== '' ? v : null;
  }

  /** game_ready, gameplay_started, gameplay_stopped, level_started, ...; a level message may
   *  carry its `{ world, level }`. */
  send(message: string, options?: Record<string, string>): void {
    void settle(() => (options ? this.sdk?.platform?.sendMessage?.(message, options) : this.sdk?.platform?.sendMessage?.(message)));
  }

  /** One custom analytics event (the console's telemetry). */
  track(name: string, data?: Record<string, string | number | boolean>): void {
    void settle(() => this.sdk?.analytics?.send?.(name, data));
  }

  /** The platform's pause: true when it asks the game to stop (an overlay, the tab hidden). */
  onPause(cb: (paused: boolean) => void): void {
    void settle(() => this.sdk?.platform?.on?.('pause_state_changed', (p) => guard(() => cb(p === true))));
  }

  /** The platform's sound switch: called now with whether to mute, then on every change. */
  onMute(cb: (muted: boolean) => void): void {
    if (!this.sdk) return;
    guard(() => cb(this.sdk?.platform?.isAudioEnabled === false));
    void settle(() => this.sdk?.platform?.on?.('audio_state_changed', (on) => guard(() => cb(on === false))));
  }

  /** The loading screen's progress (0 to 100), for the platform's own loading bar. */
  progress(percent: number): void {
    const p = Math.round(Math.min(100, Math.max(0, percent)));
    void settle(() => this.sdk?.setGameLoadingProgress?.(p));
  }

  /** Reads `keys` in one call; values come back as strings (objects are stringified again). Null
   *  when what the platform holds is unknown: the read failed, or gave no answer within
   *  STORAGE_WAIT_MS. `late` then gets how it ended: what a read past the wait answers, or null
   *  (a read that failed, before the wait or after it). An SDK with no storage at all reads as empty. */
  async load(keys: string[], late?: (got: Map<string, string> | null) => void): Promise<Map<string, string> | null> {
    const get = this.sdk?.storage?.get;
    if (typeof get !== 'function') return new Map();
    const read = (async () => {
      try {
        return toValues(keys, await get.call(this.sdk!.storage, keys, false));
      } catch {
        return null;
      }
    })();
    const got = await Promise.race([read, this.wait(STORAGE_WAIT_MS).then(() => 'timeout' as const)]);
    if (got !== 'timeout') {
      if (got === null && late) guard(() => late(null));
      return got;
    }
    if (late) void read.then((v) => guard(() => late(v)));
    return null;
  }

  /** Writes `entries` in one call. True once Bridge says they are saved ("Data successfully
   *  saved"), false when it refused or has no storage; never bounded here. */
  async save(entries: Map<string, string>): Promise<boolean> {
    const storage = this.sdk?.storage;
    if (typeof storage?.set !== 'function') return false;
    try {
      await storage.set([...entries.keys()], [...entries.values()]);
      return true;
    } catch {
      return false;
    }
  }

  /** Bridge's payments as they are, undefined without them. */
  payments(): PaymentsShape | undefined {
    return this.sdk?.payments;
  }

  /** One interstitial; `started` runs when it is on screen. Resolves true once it was shown and
   *  is over, false when it failed, was refused (a cooldown fails at once) or was given up. */
  interstitial(started?: () => void): Promise<boolean> {
    return this.ad('interstitial', started);
  }

  /** Whether this platform plays rewarded ads (the game shows its offer only then). */
  rewardedSupported(): boolean {
    return this.sdk?.advertisement?.isRewardedSupported === true;
  }

  /** Whether it has said that it plays none; an SDK that is not there or leaves it unsaid has not. */
  rewardedNone(): boolean {
    return this.sdk?.advertisement?.isRewardedSupported === false;
  }

  /** One rewarded ad, asked for by the player; `started` runs when it is on screen. Resolves true
   *  only when the platform said `rewarded` (watched through), never on a bare close. */
  rewarded(started?: () => void, placement?: string): Promise<boolean> {
    return this.ad('rewarded', started, placement);
  }

  /** Whether the game shows its own leaderboard: Bridge says `in_game` (on Playgama that is its
   *  SaaS leaderboard, enabled in the config); anything else hides it. */
  leaderboardShown(): boolean {
    return this.sdk?.leaderboards?.type === 'in_game';
  }

  setScore(id: string, score: number): void {
    if (!this.leaderboardShown()) return;
    void settle(() => this.sdk?.leaderboards?.setScore?.(id, score));
  }

  /** The leaderboard's rows, best first; empty when it cannot be read or gave no answer in time. */
  async entries(id: string): Promise<ScoreRow[]> {
    if (!this.leaderboardShown()) return [];
    return (await this.rows(id)) ?? [];
  }

  /** The leaderboard's rows of this calendar month (UTC), best first; null when this platform has
   *  no such list (Bridge rejects a period it cannot count) or gave no answer in time. */
  async monthEntries(id: string): Promise<ScoreRow[] | null> {
    if (!this.leaderboardShown()) return null;
    return this.rows(id, { period: 'monthly' });
  }

  private async rows(id: string, of?: { period: 'monthly' }): Promise<ScoreRow[] | null> {
    const read = settle(() => (of ? this.sdk?.leaderboards?.getEntries?.(id, of) : this.sdk?.leaderboards?.getEntries?.(id)));
    return toRows(await Promise.race([read, this.wait(BOARD_WAIT_MS)]), this.clean);
  }

  private ad(kind: AdKind, started?: () => void, placement: string = PLACEMENT[kind]): Promise<boolean> {
    const ad = this.sdk?.advertisement;
    const supported = kind === 'interstitial' ? ad?.isInterstitialSupported : ad?.isRewardedSupported;
    if (!ad || supported !== true || typeof ad.on !== 'function') return Promise.resolve(false);
    this.inFlight?.giveUp();
    if (this.timers.now() < this.strayUntil) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      let over = false;
      let shown = false;
      let earned = false;
      let timer: unknown;
      const finish = () => {
        if (over) return;
        over = true;
        this.timers.clear(timer);
        if (this.inFlight?.listen === listen) this.inFlight = null;
        resolve(kind === 'rewarded' ? earned : shown);
      };
      const giveUp = () => {
        this.strayUntil = this.timers.now() + AD_PLAY_MS;
        finish();
      };
      const listen = (state: unknown) => {
        if (state === 'opened') {
          shown = true;
          this.timers.clear(timer);
          timer = this.timers.set(giveUp, AD_PLAY_MS);
          guard(() => started?.());
        } else if (state === 'rewarded') earned = true;
        else if (state === 'closed' || state === 'failed') finish();
      };
      timer = this.timers.set(giveUp, AD_START_MS);
      this.inFlight = { kind, listen, giveUp };
      if (!this.subscribed.has(kind)) {
        this.subscribed.add(kind);
        void settle(() =>
          ad.on?.(`${kind}_state_changed`, (s) => {
            // late states of a given-up ad go nowhere; its end lets the next one open
            if (this.timers.now() < this.strayUntil) {
              if (s === 'closed' || s === 'failed') this.strayUntil = 0;
              return;
            }
            if (this.inFlight?.kind === kind) this.inFlight.listen(s);
          }),
        );
      }
      try {
        const asked: unknown = kind === 'interstitial' ? ad.showInterstitial?.(placement) : ad.showRewarded?.(placement);
        // a show() answering with a rejected promise is the SDK saying no, as much as a throw is:
        // uncaught, that rejection went to the page, the ad sat there until AD_START_MS, and its
        // give-up then shut every later ad out for five minutes -- the head start among them
        const then = (asked as Promise<unknown> | undefined)?.then;
        if (typeof then === 'function') void then.call(asked, undefined, () => void (shown || listen('failed')));
      } catch {
        listen('failed');
      }
    });
  }
}
