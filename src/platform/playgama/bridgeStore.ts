import type { KeyValueStore } from '../types';
import type { PlaygamaBridge } from './bridge';

/** What the store needs of Bridge; `save` answers whether the host took the batch. */
export interface StoreHost extends Pick<PlaygamaBridge, 'load'> {
  save(entries: Map<string, string>): Promise<boolean> | void;
}

// Bridge storage is asynchronous while the game's KeyValueStore is synchronous, so every key the
// game keeps is read once at boot into a cache; writes land in the cache at once and go to Bridge
// together on the next tick, one call per batch, as Playgama asks. A hidden page may get no next
// tick, so while it is hidden every write goes at once, and `flush` sends what waits.
//
// A read that failed or never answered (bridge.ts STORAGE_WAIT_MS) leaves the game on an empty
// save, and that save must never reach Bridge: the platform may hold a player's whole campaign,
// and one write of a fresh save over it would wipe it. So until the platform is known to hold
// nothing the writes stay in the cache (`held`). A read that answers late with nothing stored
// lets them go. One that answers with a save before the game has looked (boot reads the save only
// after its code is in, which on a slow line can be after the wait ran out) is taken as if it had
// come in time. After the game has looked, the writes stay back and the save waits (`late`): the
// game is playing from the empty one, and nothing it does can be kept, so it is told (`onLate`)
// and takes the stored save in place of its own once no match is on (`adoptLate`, lateSave.ts), from
// where the writes go again. A read that failed or did not answer is tried again a few times
// (REREADS, REREAD_MS apart): storage that was down for a moment, or a read the SDK never ends,
// would otherwise leave a new player's progress unsaved for the whole session.
//
// A write the host refused goes again by itself (D634): RESEND_MS later, and with every flush, until
// the host takes it. One refused again is told (`onHeld`), and so is a session whose reads all went
// unanswered: neither is saved, and the player may be told so.

/** Tries after a failed read, and the wait before each. */
export const REREADS = 2;
export const REREAD_MS = 20_000;
/** The wait before a refused write goes again. */
export const RESEND_MS = 30_000;

export class BridgeStore implements KeyValueStore {
  private pending = new Map<string, string>();
  private queued = false;
  /** Whether a read has answered (a save or nothing), late or not: no more reads after that. */
  private known: boolean;
  private rereads = 0;
  /** Whether the game has read from the cache yet (a late save is taken only before that). */
  private looked = false;
  /** A save that answered after the game had looked, until the game takes it. */
  private late: Map<string, string> | null = null;
  private lateListener: (() => void) | null = null;
  /** The writes the host has not answered yet, and the keys whose last one it refused (confirm). */
  private readonly writing = new Set<Promise<void>>();
  private readonly refused = new Set<string>();
  /** The number of the batch each key last went with: an older one's answer says nothing of it. */
  private readonly last = new Map<string, number>();
  private batches = 0;
  /** Whether a resend is on its way (one timer at most). */
  private resending = false;
  private heldListener: ((detail: string) => void) | null = null;
  /** What onHeld is owed from before it listened. */
  private unheard: string | null = null;

  private constructor(
    private readonly bridge: StoreHost,
    private readonly keys: string[],
    private readonly cache: Map<string, string>,
    private readonly later: (fn: () => void) => void,
    private readonly hidden: () => boolean,
    private readonly retry: (fn: () => void) => void,
    private readonly resend: (fn: () => void) => void,
    /** True while what the platform holds is unknown, or known to be a save this cache is not. */
    public held: boolean,
  ) {
    this.known = !held;
  }

  static async create(
    bridge: StoreHost,
    keys: string[],
    later: (fn: () => void) => void = (fn) => void setTimeout(fn, 0),
    hidden: () => boolean = () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
    retry: (fn: () => void) => void = (fn) => void setTimeout(fn, REREAD_MS),
    resend: (fn: () => void) => void = (fn) => void setTimeout(fn, RESEND_MS),
  ): Promise<BridgeStore> {
    let store: BridgeStore | null = null;
    let early: Map<string, string> | null | undefined;
    const got = await bridge.load(keys, (late) => (store ? store.answer(late) : (early = late)));
    store = new BridgeStore(bridge, keys, got ?? new Map(), later, hidden, retry, resend, got === null);
    if (got === null) console.warn('[hexfront] Bridge storage did not answer: playing without the save, nothing is written');
    if (early) store.answer(early);
    // failed or never answered: ask again later (a hung read that answers after all still counts)
    if (got === null) store.reread();
    return store;
  }

  /** What a read that boot stopped waiting for, or a read made again, answered at last (a failed
   *  one is not an answer: the read that returned null has already asked for the next try). */
  private answer(got: Map<string, string> | null): void {
    if (this.known || got === null) return;
    this.known = true;
    if (got.size > 0) {
      if (!this.looked) {
        for (const [k, v] of got) this.cache.set(k, v);
        this.held = false;
        return;
      }
      console.warn('[hexfront] Bridge storage answered late with a save: this session is not written until the game takes it');
      this.late = got;
      this.lateListener?.();
      return;
    }
    this.held = false;
    for (const [k, v] of this.cache) this.pending.set(k, v);
    this.flush();
  }

  /** Called once a save has answered too late to be read at boot (now, if one already has). */
  onLate(listener: () => void): void {
    this.lateListener = listener;
    if (this.late) listener();
  }

  /** Called with the key and the reason each time the host refuses a write made again, and once
   *  when no read was answered (now, if it already happened). */
  onHeld(listener: (detail: string) => void): void {
    this.heldListener = listener;
    if (this.unheard !== null) listener(this.unheard);
    this.unheard = null;
  }

  private tellHeld(detail: string): void {
    if (this.heldListener) this.heldListener(detail);
    else this.unheard = detail;
  }

  /** The late save takes the place of this session's in the cache, and the writes go again (it is
   *  what the platform holds). False when there is none. The game reads its save again after. */
  adoptLate(): boolean {
    const got = this.late;
    if (!got) return false;
    this.late = null;
    this.cache.clear();
    for (const [k, v] of got) this.cache.set(k, v);
    this.pending.clear();
    this.refused.clear();
    this.held = false;
    return true;
  }

  /** One more read, later, while tries are left. A read that failed asks for the next at once; one
   *  that timed out is not waited for (an SDK read may never end), so the next goes out beside it,
   *  and whichever answers first counts (`known`): at most REREADS + 1 reads, of the same storage. */
  private reread(): void {
    if (this.rereads >= REREADS) return this.known ? undefined : this.tellHeld('unread');
    this.rereads++;
    this.retry(() => {
      if (this.known) return;
      void this.bridge.load(this.keys, (late) => this.answer(late)).then((got) => {
        if (got) this.answer(got);
        else this.reread();
      });
    });
  }

  getItem(key: string): string | null {
    this.looked = true;
    return this.cache.get(key) ?? null;
  }

  /** What the platform holds under `key` now, past the cache: another tab may have written since.
   *  Null when it holds nothing or does not answer. The cache stays as it is. */
  async fresh(key: string): Promise<string | null> {
    return (await this.bridge.load([key]))?.get(key) ?? null;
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

  /** Sends what waits, and once more what the host refused. */
  flush(): void {
    this.queued = false;
    if (this.held) return;
    const again = new Set(this.refused);
    this.refused.clear();
    for (const key of again) {
      const value = this.cache.get(key);
      if (value !== undefined && !this.pending.has(key)) this.pending.set(key, value);
    }
    if (this.pending.size === 0) return;
    const batch = this.pending, n = ++this.batches;
    this.pending = new Map();
    for (const key of batch.keys()) this.last.set(key, n);
    const sent = this.bridge.save(batch);
    if (!sent) return;
    const answered = sent.then((ok) => {
      this.writing.delete(answered);
      if (ok) return;
      for (const key of batch.keys()) {
        if (this.last.get(key) !== n) continue;
        this.refused.add(key);
        if (again.has(key)) this.tellHeld(`${key}: refused`);
      }
      this.sendAgain();
    });
    this.writing.add(answered);
  }

  private sendAgain(): void {
    if (this.resending || this.refused.size === 0) return;
    this.resending = true;
    this.resend(() => {
      this.resending = false;
      this.flush();
    });
  }

  /** Sends what waits and what was refused (flush), and answers whether all of it is
   *  saved: what a purchase is consumed after (bridgePayments.ts). False at once while the writes
   *  are held back. A host that never answers a write leaves this open: the caller bounds it. */
  async confirm(): Promise<boolean> {
    if (this.held) return false;
    this.flush();
    await Promise.all(this.writing);
    return !this.held && this.refused.size === 0;
  }
}
