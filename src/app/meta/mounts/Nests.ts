// The nests: an egg lies in one for some hours, then a mount comes out. Which egg it is shows as it
// is laid in, which mount only as it hatches; both are drawn from the save's own number and one of the
// count `mounts.n`, so coming back does not draw again. The egg keeps the number it was laid in with:
// what is in it does not change by laying or hatching another. The rules alone, over one save.
//
// Only when an egg was laid in is saved. A clock put back brings that down to the present (MetaClock
// and the save's own checks), which costs the time already sat and never gives any.

import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import { commanderLevel } from '../core/economy/commander';
import type { MetaState } from '../core/metaState';
import { seedOf } from '../core/seed';
import { Prng } from '../../../sim/prng';
import { SPECIES, type Mount } from './Stable';

export const HOUR_MS = 3600000;
/** What `nests[i].egg` holds: 0 for empty, 1 one of the first eggs, 2 to 4 the table's three. */
const FIRST = 1, KIND = 2;
/** `meta.seen`: absent until the first eggs were given, then 1 and one more for each laid in. */
export const FIRST_KEY = 'mounts.first';

export interface Nest {
  i: number;
  /** The commander's level that opens it; 0: it is open. */
  opensAt: number;
  /** The egg in it by its row in the table (0 common, 1 rare, 2 epic); -1: empty. */
  egg: number;
  /** Milliseconds it needs in all and still. */
  ms: number;
  left: number;
  ready: boolean;
}

export class Nests {
  constructor(private readonly meta: MetaState) {}

  /** Every nest there is, the open ones first. */
  list(now: number): Nest[] {
    return E.nestAt.map((_, i) => this.at(i, now));
  }

  at(i: number, now: number): Nest {
    const lv = E.nestAt[i] ?? Infinity, laid = this.meta.mounts.nests[i], what = laid?.egg ?? 0;
    const egg = what <= 0 ? -1 : what < KIND ? 0 : Math.min(E.eggs.length - 1, what - KIND);
    const ms = egg < 0 ? 0 : what === FIRST ? E.firstMinutes * 60000 : E.eggs[egg]!.hours * HOUR_MS;
    const left = egg < 0 ? 0 : Math.max(0, ms - Math.max(0, now - laid!.at));
    return { i, opensAt: egg < 0 && commanderLevel(this.meta.xp) < lv ? lv : 0, egg, ms, left, ready: egg >= 0 && left === 0 };
  }

  /** The nests an egg can be laid in now. */
  empty(now: number): Nest[] {
    return this.list(now).filter((n) => n.egg < 0 && !n.opensAt);
  }

  /** Lays an egg in; it must have been taken from the purse in the same write. */
  lay(i: number, now: number): void {
    const { mounts, seen, salt } = this.meta, first = seen[FIRST_KEY] ?? 0;
    while (mounts.nests.length <= i) mounts.nests.push({ egg: 0, at: 0, n: 0 });
    let egg = FIRST;
    if (first >= 1 && first <= E.first) seen[FIRST_KEY] = first + 1;
    else egg = KIND + Nests.kind(new Prng(seedOf(salt, 'mount_egg', mounts.n)));
    mounts.nests[i] = { egg, at: Math.max(1, now), n: ++mounts.n }; // counted first: 0 is no number
  }

  /** What comes out of nest `i` when it does. An egg without a number is from before they were kept
   *  (0.12.1) and hatches as it did then, by the count of the moment. */
  inside(i: number, now: number): Mount {
    const { mounts, salt } = this.meta;
    const id = new Prng(seedOf(salt, 'mount_hatch', mounts.nests[i]?.n || mounts.n)).int(SPECIES);
    return { id, grade: E.eggs[Math.max(0, this.at(i, now).egg)]!.grade };
  }

  /** The nest is empty again, its egg hatched. */
  clear(i: number): void {
    this.meta.mounts.nests[i] = { egg: 0, at: 0, n: 0 };
    this.meta.mounts.n++;
  }

  /** So many milliseconds less to wait. */
  hasten(i: number, ms: number): void {
    const laid = this.meta.mounts.nests[i];
    if (laid?.egg) laid.at = Math.max(1, laid.at - ms);
  }

  /** The gems that end the wait now. */
  static price(left: number): number {
    return Math.ceil((left / HOUR_MS) * E.gemsPerHour);
  }

  private static kind(rng: Prng): number {
    let at = rng.int(E.eggs.reduce((sum, e) => sum + e.odds, 0));
    return Math.max(0, E.eggs.findIndex((e) => (at -= e.odds) < 0));
  }
}
