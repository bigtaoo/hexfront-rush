// The grid of mounts and who of them rides along (META-PLAN.md 5.7): the rules alone, over one save's
// `meta.mounts`, so a trial of them on a copy (MetaHub.trial) is the same code as the real thing.
//
//  - A place holds one number: 0 for empty, else 1 + species + 8 x (grade - 1). Whatever else a
//    broken save has there reads as empty.
//  - Two of the same grade make one of the next, whatever their species: it stands where the second
//    one stood and is of its species, so the player says which it becomes. Nothing is left to chance.
//  - The team is read, never trusted: a post that names an empty place, one out of the grid or one
//    named before it is vacant, and a vacant post is taken by the best mount not riding. So nobody
//    rides alone while mounts stand idle, and a merge can leave no hole.
//  - What is made of a mount that was riding takes its post, the better one if both were.

import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import type { MetaState } from '../core/metaState';

export const SPECIES = 8;
/** The posts: 0 the main mount, 1 and 2 the helpers. */
export const POSTS = 3;

export interface Mount {
  /** 0 to 7: the row of the table and the picture. */
  id: number;
  /** 1 to 9. */
  grade: number;
}
/** What came of bringing one place to another. */
export type Drop = 'merged' | 'moved' | 'swapped' | 'top' | 'none';

export class Stable {
  constructor(private readonly m: MetaState['mounts']) {}

  static pack({ id, grade }: Mount): number {
    return 1 + id + SPECIES * (grade - 1);
  }

  static unpack(code: number | undefined): Mount | null {
    if (!Number.isInteger(code) || code! < 1 || code! > SPECIES * E.gradeMax) return null;
    return { id: (code! - 1) % SPECIES, grade: 1 + Math.floor((code! - 1) / SPECIES) };
  }

  get size(): number {
    return this.m.grid.length;
  }

  at(place: number): Mount | null {
    return Stable.unpack(this.m.grid[place]);
  }

  /** The first empty place; -1: the grid is full. */
  get room(): number {
    return this.m.grid.findIndex((_, i) => !this.at(i));
  }

  /** The places that hold one. */
  get taken(): number[] {
    return this.m.grid.flatMap((_, i) => (this.at(i) ? [i] : []));
  }

  /** Puts a new one in the first empty place: which; -1 for none. */
  add(mount: Mount): number {
    const place = this.room;
    if (place >= 0) this.m.grid[place] = Stable.pack(mount);
    return place;
  }

  /** The places of the main mount and the two helpers; -1 where nobody is left to ride. */
  team(): number[] {
    const posts: number[] = [];
    for (let i = 0; i < POSTS; i++) {
      const place = (this.m.worn[i] ?? 0) - 1;
      posts.push(this.at(place) && !posts.includes(place) ? place : -1);
    }
    return this.filled(posts);
  }

  /** What may be done with `from` brought onto `to`. */
  drop(from: number, to: number): Drop {
    const a = this.at(from), b = this.at(to);
    if (!a || from === to || to < 0 || to >= this.size) return 'none';
    if (!b) return 'moved';
    if (a.grade !== b.grade) return 'swapped';
    return a.grade < E.gradeMax ? 'merged' : 'top';
  }

  /** Does it: two of a grade become one, others change places. */
  bring(from: number, to: number): Drop {
    const what = this.drop(from, to);
    if (what === 'none' || what === 'top') return what;
    const { grid } = this.m, posts = this.team();
    if (what === 'merged') {
      const { id, grade } = this.at(to)!;
      const post = Math.min(...[from, to].map((p) => posts.indexOf(p)).filter((p) => p >= 0));
      grid[to] = Stable.pack({ id, grade: grade + 1 });
      grid[from] = 0;
      this.wear(posts.map((p, i) => (i === post ? to : p === from || p === to ? -1 : p)));
      return what;
    }
    [grid[from], grid[to]] = [this.at(to) ? grid[to]! : 0, grid[from]!];
    this.wear(posts.map((p) => (p === from ? to : p === to ? from : p)));
    return what;
  }

  /** Has the one at `place` ride at `post`; one that rides already changes with who is there. */
  ride(place: number, post: number): boolean {
    const posts = this.team(), was = posts.indexOf(place);
    if (!this.at(place) || post < 0 || post >= POSTS || was === post) return false;
    if (was >= 0) posts[was] = posts[post]!;
    posts[post] = place;
    this.wear(posts);
    return true;
  }

  /** The highest three, the best one in front; those riding first where grades are the same. */
  best(): number[] {
    return this.filled(new Array<number>(POSTS).fill(-1), this.team());
  }

  /** The highest grades ride already, in the right order. */
  get atBest(): boolean {
    const grades = (posts: number[]) => posts.map((p) => this.at(p)?.grade ?? 0).join();
    return grades(this.team()) === grades(this.best());
  }

  wear(posts: readonly number[]): void {
    this.m.worn = this.filled(posts).map((p) => p + 1);
  }

  /** Two places whose mounts make one without the team giving less than before; null: none. The
   *  second is the one that rides, if either does: it is the one that stays where it is. */
  pair(): [number, number] | null {
    const posts = this.team(), { taken } = this;
    const grades = taken.map((p) => this.at(p)!.grade), now = Stable.worth(grades);
    for (let g = 1; g < E.gradeMax; g++) {
      const same = taken.filter((p) => this.at(p)!.grade === g).sort((a, b) => Number(posts.includes(a)) - Number(posts.includes(b)));
      if (same.length < 2) continue;
      const left = [...grades];
      left.splice(left.indexOf(g), 1);
      left.splice(left.indexOf(g), 1, g + 1);
      if (Stable.worth(left) >= now) return [same[0]!, same[1]!];
    }
    return null;
  }

  /** What the best three of these grades give, in parts of the main mount's top. */
  private static worth(grades: readonly number[]): number {
    const [main = 0, ...rest] = grades.map((g) => E.curve[g - 1]!).sort((a, b) => b - a);
    return 100 * main + E.helper * rest.slice(0, POSTS - 1).reduce((a, b) => a + b, 0);
  }

  /** `posts` with the vacant ones taken, the first by the best of the others: the higher grade, then
   *  who comes first in `prefer`, then in the grid. */
  private filled(posts: readonly number[], prefer: readonly number[] = []): number[] {
    const out = [...posts], rank = (p: number): number => (prefer.includes(p) ? prefer.indexOf(p) : POSTS + p);
    const free = this.taken.filter((p) => !out.includes(p)).sort((a, b) => this.at(b)!.grade - this.at(a)!.grade || rank(a) - rank(b));
    return out.map((p) => (p >= 0 ? p : (free.shift() ?? -1)));
  }
}
