// The recordings the game keeps of its own matches (recorder.ts makes them): the last KEEP of them
// in this browser's IndexedDB, for the dev menu's list, `?replay=` and the console. A record is a
// replay (sim/replay.ts: config, command log, hashes) with a label round it, so anything that
// reads a replay file reads a record too (replayFile.ts replayFromJson takes `{replay}`).
//
// Nothing here is ever sent anywhere: the shared upload is replayUpload.ts, behind its switch. A
// store that cannot open (a private window, a portal's sandbox without IndexedDB) leaves the game
// without recordings, never without the game.

import type { Replay } from '../sim/replay';

export type RecEnd = 'won' | 'lost' | 'drawn' | 'quit' | 'hidden';

export interface ReplayRecord {
  /** Says what the file is, for whoever opens it without context. */
  kind: 'hexfront-replay';
  /** Unique, sortable, safe as a file name: `20261130-153012-solo-1-3`. */
  id: string;
  /** When the match began (ms since 1970). */
  at: number;
  /** The game build that played it (__HF_BUILD__); the engine version is replay.v. */
  build: string;
  mode: 'solo' | 'online';
  /** What was played: `1-3`, `1-3 hard`, `quick`, `daily 812`, `online`. */
  label: string;
  /** The side this player had. */
  team: number;
  /** How it ended, or how it was left: a `hidden` one may be saved again later. */
  end: RecEnd;
  replay: Replay;
}

/** The list's row: a record without its replay. */
export type RecordMeta = Omit<ReplayRecord, 'replay'> & { v: number; ticks: number };

export const metaOf = (r: ReplayRecord): RecordMeta => {
  const { replay, ...rest } = r;
  return { ...rest, v: replay.v, ticks: replay.endTick };
};

/** Records kept, newest first; a match is a few kilobytes to a few tens. */
export const KEEP = 30;

export interface RecordStore {
  put(r: ReplayRecord): Promise<void>;
  /** Newest first. */
  list(): Promise<RecordMeta[]>;
  get(id: string): Promise<ReplayRecord | null>;
}

const newestFirst = (a: { at: number; id: string }, b: { at: number; id: string }): number => b.at - a.at || (b.id < a.id ? -1 : 1);

/** For tests and for a page without IndexedDB. */
export class MemoryStore implements RecordStore {
  readonly recs = new Map<string, ReplayRecord>();
  private readonly keep: number;
  // a plain field, not a parameter property: `npm run replay` runs under node's type stripping
  constructor(keep = KEEP) {
    this.keep = keep;
  }
  async put(r: ReplayRecord): Promise<void> {
    this.recs.set(r.id, r);
    const old = [...this.recs.values()].sort(newestFirst).slice(this.keep);
    for (const o of old) this.recs.delete(o.id);
  }
  async list(): Promise<RecordMeta[]> {
    return [...this.recs.values()].sort(newestFirst).map(metaOf);
  }
  async get(id: string): Promise<ReplayRecord | null> {
    return this.recs.get(id) ?? null;
  }
}

const DB = 'hexfront-replays', OS = 'rec';

const req = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });

/** The browser's store, or null where IndexedDB is missing. A failure later rejects that one call. */
export function idbStore(keep = KEEP): RecordStore | null {
  let idb: IDBFactory;
  try {
    idb = indexedDB;
    if (!idb) return null;
  } catch {
    return null;
  }
  let opened: Promise<IDBDatabase> | null = null;
  const db = (): Promise<IDBDatabase> => {
    opened ??= new Promise((ok, fail) => {
      const o = idb.open(DB, 1);
      o.onupgradeneeded = () => o.result.createObjectStore(OS, { keyPath: 'id' });
      o.onsuccess = () => ok(o.result);
      o.onerror = () => fail(o.error);
    });
    return opened;
  };
  const all = async (): Promise<ReplayRecord[]> => {
    const d = await db();
    return req(d.transaction(OS).objectStore(OS).getAll() as IDBRequest<ReplayRecord[]>);
  };
  return {
    async put(r) {
      const d = await db();
      await req(d.transaction(OS, 'readwrite').objectStore(OS).put(r));
      const old = (await all()).sort(newestFirst).slice(keep);
      if (!old.length) return;
      const os = d.transaction(OS, 'readwrite').objectStore(OS);
      await Promise.all(old.map((o) => req(os.delete(o.id))));
    },
    async list() {
      return (await all()).sort(newestFirst).map(metaOf);
    },
    async get(id) {
      const d = await db();
      return ((await req(d.transaction(OS).objectStore(OS).get(id))) as ReplayRecord | undefined) ?? null;
    },
  };
}

/** A record as a downloaded file (the dev menu's export). */
export function downloadRecord(r: ReplayRecord): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${r.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
