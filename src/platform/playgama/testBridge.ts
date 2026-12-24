import { PlaygamaBridge, STORAGE_WAIT_MS, type BridgeGlobal, type BridgeShape, type PaymentsShape, type Timers } from './bridge';

// A stand-in for Playgama's Bridge script in the tests: it records what the game sends and lets a
// test fire the platform's events and answer ads by hand.

export interface FakeBridge {
  global: BridgeGlobal;
  messages: string[];
  /** The options a message went with, by its index in `messages` (only those that had any). */
  options: Record<number, Record<string, string>>;
  /** The custom analytics events, as [name, data]. */
  events: [string, Record<string, string | number | boolean> | undefined][];
  saved: [string[], string[]][];
  /** How many interstitials were asked for. */
  shown: number;
  /** How many rewarded ads were asked for. */
  rewards: number;
  /** The placement each was asked for (undefined: the SDK's own default). */
  placements: (string | undefined)[];
  /** The scores set, as [leaderboard, score]. */
  scores: [string, number][];
  /** The leaderboard lists asked for, as [leaderboard, period]. */
  lists: [string, string | undefined][];
  emit(event: string, value: unknown): void;
}

export function fakeBridge(opts: { id?: string; stored?: Record<string, unknown>; adblock?: boolean; audio?: boolean; interstitial?: boolean; rewarded?: boolean; refuse?: boolean; language?: string; name?: string | null; board?: string; entries?: unknown;
  /** The month's list; without it Bridge knows no months and rejects. */
  month?: unknown;
  /** Answers a storage.set in place of the plain yes. */
  store?: () => Promise<void>;
  /** A shop's page (testShop.ts). */
  payments?: PaymentsShape } = {}): FakeBridge {
  const listeners = new Map<string, ((v: unknown) => void)[]>();
  const on = (event: string, cb: (v: unknown) => void) => void listeners.set(event, [...(listeners.get(event) ?? []), cb]);
  const fake: FakeBridge = {
    global: {},
    messages: [],
    options: {},
    events: [],
    saved: [],
    shown: 0,
    rewards: 0,
    placements: [],
    scores: [],
    lists: [],
    emit: (event, value) => listeners.get(event)?.forEach((cb) => cb(value)),
  };
  const bridge: BridgeShape = {
    initialize: async () => {},
    version: '2.9.0',
    platform: { id: opts.id ?? 'playgama', language: opts.language, isAudioEnabled: opts.audio ?? true, on, sendMessage: (m, o) => {
        if (o) fake.options[fake.messages.length] = o;
        fake.messages.push(m);
      },
    },
    player: { name: opts.name },
    analytics: { send: (name, data) => void fake.events.push([name, data]) },
    storage: {
      get: async (keys) => keys.map((k) => opts.stored?.[k] ?? null),
      set: (keys, values) => {
        fake.saved.push([keys, values]);
        return opts.store?.() ?? Promise.resolve();
      },
    },
    advertisement: {
      isInterstitialSupported: opts.interstitial ?? true,
      checkAdBlock: async () => opts.adblock === true,
      showInterstitial: () => {
        fake.shown++;
        return opts.refuse === true ? Promise.reject(new Error('no ad')) : undefined;
      },
      isRewardedSupported: opts.rewarded ?? true,
      showRewarded: (placement) => {
        fake.rewards++;
        fake.placements.push(placement);
        return opts.refuse === true ? Promise.reject(new Error('no ad')) : undefined;
      },
      on,
    },
    leaderboards: {
      type: opts.board ?? 'not_available',
      setScore: async (id, score) => void fake.scores.push([id, score]),
      getEntries: async (id, o) => {
        fake.lists.push([id, o?.period]);
        if (!o?.period) return opts.entries ?? [];
        if (o.period !== 'monthly' || opts.month === undefined) throw new Error('no such period');
        return opts.month;
      },
    },
    payments: opts.payments,
  };
  fake.global.bridge = bridge;
  return fake;
}

/** Timers a test moves by hand. */
export function handTimers(): Timers & { advance(ms: number): void } {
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

/** A wait that is never over: whatever is asked answers by itself. */
export const noWait = () => new Promise<void>(() => {});

/** A bridge whose storage.get answers only when the test says so; `wait` fires on `timeout()`. */
export async function slowStore(stored: Record<string, string> = {}) {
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

/** The promises already settled, and what hangs on them. */
export const ticks = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
