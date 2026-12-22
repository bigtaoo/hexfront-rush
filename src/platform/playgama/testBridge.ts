import type { BridgeGlobal, BridgeShape } from './bridge';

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
  emit(event: string, value: unknown): void;
}

export function fakeBridge(opts: { id?: string; stored?: Record<string, unknown>; adblock?: boolean; audio?: boolean; interstitial?: boolean; rewarded?: boolean; refuse?: boolean; language?: string; board?: string; entries?: unknown } = {}): FakeBridge {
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
    analytics: { send: (name, data) => void fake.events.push([name, data]) },
    storage: {
      get: async (keys) => keys.map((k) => opts.stored?.[k] ?? null),
      set: async (keys, values) => void fake.saved.push([keys, values]),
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
      getEntries: async () => opts.entries ?? [],
    },
  };
  fake.global.bridge = bridge;
  return fake;
}
