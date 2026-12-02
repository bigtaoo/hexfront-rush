import type { KeyValueStore } from '../types';
import type { PlaygamaBridge } from './bridge';

// Bridge storage is asynchronous while the game's KeyValueStore is synchronous, so every key the
// game keeps is read once at boot into a cache; writes land in the cache at once and go to Bridge
// together on the next tick, one call per batch, as Playgama asks. A hidden page may get no next
// tick, so while it is hidden every write goes at once, and `flush` sends what waits.
//
// A read that failed or never answered (bridge.ts STORAGE_WAIT_MS) leaves the game on an empty
// save, and that save must never reach Bridge: the platform may hold a player's whole campaign,
// and one write of a fresh save over it would wipe it. So until the platform is known to hold
// nothing the writes stay in the cache (`held`). A read that answers late with nothing stored
// lets them go; one that answers with a save keeps them back for good: the game is already
// playing from the empty one, and the stored save is still there for the next visit.

export class BridgeStore implements KeyValueStore {
  private pending = new Map<string, string>();
  private queued = false;

  private constructor(
    private readonly bridge: Pick<PlaygamaBridge, 'save'>,
    private readonly cache: Map<string, string>,
    private readonly later: (fn: () => void) => void,
    private readonly hidden: () => boolean,
    /** True while what the platform holds is unknown, or known to be a save this cache is not. */
    public held: boolean,
  ) {}

  static async create(
    bridge: Pick<PlaygamaBridge, 'save' | 'load'>,
    keys: string[],
    later: (fn: () => void) => void = (fn) => void setTimeout(fn, 0),
    hidden: () => boolean = () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  ): Promise<BridgeStore> {
    let store: BridgeStore | null = null;
    let early: Map<string, string> | null | undefined;
    const got = await bridge.load(keys, (late) => (store ? store.answer(late) : (early = late)));
    store = new BridgeStore(bridge, got ?? new Map(), later, hidden, got === null);
    if (got === null) console.warn('[hexfront] Bridge storage did not answer: playing without the save, nothing is written');
    if (early !== undefined) store.answer(early);
    return store;
  }

  /** A read that came after boot stopped waiting for it. */
  private answer(got: Map<string, string> | null): void {
    if (!this.held || got === null) return;
    if (got.size > 0) {
      console.warn('[hexfront] Bridge storage answered late with a save: it is kept, this session is not written');
      return;
    }
    this.held = false;
    for (const [k, v] of this.cache) this.pending.set(k, v);
    this.flush();
  }

  getItem(key: string): string | null {
    return this.cache.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.cache.set(key, value);
    if (this.held) return;
    this.pending.set(key, value);
    if (this.hidden()) return this.flush();
    if (this.queued) return;
    this.queued = true;
    this.later(() => this.flush());
  }

  flush(): void {
    this.queued = false;
    if (this.held || this.pending.size === 0) return;
    const batch = this.pending;
    this.pending = new Map();
    this.bridge.save(batch);
  }
}
