// The save's building blocks: each Field knows its default, how to clean whatever was stored under
// it, and -- for the ones that hold a time -- what to do when the device's clock turns out to have
// been put back. metaState.ts lists the meta save as one shape of these, so the type, the defaults,
// the cleaning and the clock rule of a field are a single line there and can never disagree.
// A cleaner never throws and is idempotent: cleaning a cleaned value gives the same value.

/** The time a save is moved back to (metaClock.ts): every stamp later than this comes down to it. */
export interface Rewind {
  ms: number;
  day: number;
  week: number;
  season: number;
}

export interface Field<T> {
  fresh(): T;
  /** The stored value, made valid: anything missing, foreign or out of range is the default. */
  clean(v: unknown): T;
  /** The value once the clock has gone back; left out by the fields that hold no time. */
  rewind?(v: T, to: Rewind): T;
}

export type Valued<F> = F extends Field<infer T> ? T : never;
/** The plain object a shape stores (a mapped type, so the shape's comments show on its fields). */
export type Stored<S> = { -readonly [K in keyof S]: Valued<S[K]> };

/** The most any count goes to: far past what play or money reaches, well inside a safe integer. */
export const COUNT_MAX = 1e9;

const whole = (v: unknown, lo: number, hi: number, std: number): number =>
  (typeof v === 'number' && Number.isSafeInteger(v) && v >= lo && v <= hi ? v : std);

/** A whole number from lo to hi. Out of range is the default, not the nearest end: a value the
 *  game never wrote says nothing about what was meant. */
export const int = (lo: number, hi: number, std = lo): Field<number> => ({ fresh: () => std, clean: (v) => whole(v, lo, hi, std) });

/** Something counted, from 0 up. Too much is the most (a long-played save loses nothing), a
 *  fraction is rounded down. */
export const count = (): Field<number> => ({
  fresh: () => 0,
  clean: (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), COUNT_MAX) : 0),
});

export const flag = (): Field<boolean> => ({ fresh: () => false, clean: (v) => v === true });

/** Up to 30 yes/no answers in one number. */
export const bits = (): Field<number> => int(0, 0x3fffffff);

// ---- times: none yet is 0 for ms and -1 for the others ----

const DAY_MAX = 1e7;
const stamp = (hi: number, none: number, at: (to: Rewind) => number): Field<number> => ({
  ...int(none, hi, none),
  rewind: (v, to) => Math.min(v, at(to)),
});
/** A moment in ms since 1970. */
export const msStamp = (): Field<number> => stamp(Number.MAX_SAFE_INTEGER, 0, (to) => to.ms);
/** A day, week or season something last happened in (metaClock.ts dayKey, weekKey, season). */
export const dayStamp = (): Field<number> => stamp(DAY_MAX, -1, (to) => to.day);
export const weekStamp = (): Field<number> => stamp(DAY_MAX, -1, (to) => to.week);
export const seasonStamp = (): Field<number> => stamp(DAY_MAX, -1, (to) => to.season);
/** The last day of something that runs out. It lies ahead by nature, so it only comes down as far
 *  as `ahead` days from now, the furthest it can honestly be. */
export const untilDay = (ahead: number): Field<number> => stamp(DAY_MAX, -1, (to) => to.day + ahead);
/** The moment something running out ends, at most `ahead` ms from now: a clock corrected by a
 *  second must not end it. */
export const untilMs = (ahead: number): Field<number> => stamp(Number.MAX_SAFE_INTEGER, 0, (to) => to.ms + ahead);

// ---- several of them ----

/** Exactly n values, one per known thing (a troop, a building, a slot). A longer list (from a
 *  newer build) is cut, a shorter one filled up. */
export const row = <T>(n: number, f: Field<T>): Field<T[]> => ({
  fresh: () => Array.from({ length: n }, () => f.fresh()),
  clean: (v) => Array.from({ length: n }, (_, i) => f.clean(Array.isArray(v) ? v[i] : undefined)),
  ...(f.rewind ? { rewind: (v: T[], to: Rewind) => v.map((x) => f.rewind!(x, to)) } : {}),
});

/** From none to max values, in the order stored. */
export const list = <T>(max: number, f: Field<T>): Field<T[]> => ({
  fresh: () => [],
  clean: (v) => (Array.isArray(v) ? v.slice(0, max).map((x) => f.clean(x)) : []),
  ...(f.rewind ? { rewind: (v: T[], to: Rewind) => v.map((x) => f.rewind!(x, to)) } : {}),
});

/** A set of ids (whole numbers from 0), each once, in ascending order; a bad one is dropped. */
export const ids = (max: number): Field<number[]> => ({
  fresh: () => [],
  clean: (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => whole(x, 0, COUNT_MAX, -1) >= 0) as number[])].sort((a, b) => a - b).slice(0, max) : []),
});

/** The last few short strings (purchase ids): the newest are kept. */
export const texts = (max: number): Field<string[]> => ({
  fresh: () => [],
  clean: (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x !== '' && x.length <= 200).slice(-max) as string[] : []),
});

const KEY = /^[A-Za-z0-9][A-Za-z0-9_.]{0,39}$/;

/** Values under names or ids decided elsewhere ("7", "win", "shop.gems"). One that cleans to its
 *  default is not stored, so an absent key and the default always mean the same. */
export const table = <T>(f: Field<T>, max = 400): Field<Record<string, T>> => {
  const map = (v: Record<string, unknown>, to: (x: unknown) => T): Record<string, T> => {
    const out: Record<string, T> = {};
    const none = JSON.stringify(f.fresh());
    let n = 0;
    for (const k of Object.keys(v)) {
      if (n >= max || !KEY.test(k)) continue;
      const x = to(v[k]);
      if (JSON.stringify(x) === none) continue;
      out[k] = x;
      n++;
    }
    return out;
  };
  return {
    fresh: () => ({}),
    clean: (v) => (v && typeof v === 'object' && !Array.isArray(v) ? map(v as Record<string, unknown>, (x) => f.clean(x)) : {}),
    ...(f.rewind ? { rewind: (v: Record<string, T>, to: Rewind) => map(v, (x) => f.rewind!(x as T, to)) } : {}),
  };
};

/** An object with these fields and no others. */
export const shape = <S extends Record<string, Field<any>>>(s: S): Field<Stored<S>> => {
  const each = (f: (k: string, field: Field<unknown>) => unknown): Stored<S> => Object.fromEntries(Object.keys(s).map((k) => [k, f(k, s[k]!)])) as Stored<S>;
  return {
    fresh: () => each((_, f) => f.fresh()),
    clean: (v) => {
      const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
      return each((k, f) => f.clean(r[k]));
    },
    rewind: (v, to) => each((k, f) => (f.rewind ? f.rewind(v[k], to) : v[k])),
  };
};
