// Troops of one kind and one side standing on one tile, drawn as one (D215). By the middle of a match
// a lane carried two to six troops of a kind on one hex, each a full body with its own ring and
// bar, piled into a blot nobody could count. Now two or more of a kind on a tile show as
// their lowest-numbered member with a count on a tag (squadTag.ts); the rest fade out (alpha 0, so
// they cost nothing to draw) and come back as soon as they step off or the knot thins.
//
// Counted from the sim's own tile (Unit.tile, kept by troops.ts), in typed arrays sized once per
// board: a frame makes no objects and touches only the slots it filled.

import type { Unit } from '../sim/types';
import { UNIT_KEYS, type UnitKey } from '../sim/rules';
import { BIRTH_MAX, unitAge } from './birth';

/** The fewest troops a tile has to hold for them to be drawn as one. Three or more of a kind on a
 *  hex were one to three knots a board at 2:30 (seeds 11, 17, 22) and changed little; two of a kind
 *  were nine to fourteen, and two bodies on one hex already cover each other at play zoom. */
export const SQUAD_MIN = 2;
/** How long a troop takes to fade into its squad or back out of it (s). */
export const MERGE_S = 0.18;
/** Team slots (the sim's teams are 1 and 2; 0 kept so the index is the team). */
const TEAM_N = 3;
const KIND = Object.fromEntries(UNIT_KEYS.map((k, i) => [k, i])) as Record<UnitKey, number>;

/** A troop's opacity eased `dt` s toward `to` (1 shown, 0 merged), over MERGE_S. */
export const mergeStep = (a: number, to: number, dt: number): number =>
  to > a ? Math.min(to, a + dt / MERGE_S) : Math.max(to, a - dt / MERGE_S);

export class Squads {
  /** Per slot (tile, team, kind): the troops counted and the lowest id among them. */
  private cnt = new Int32Array(0);
  private lead = new Int32Array(0);
  /** Per slot: the squad's health and full health summed, and its last hit's tick (D312). */
  private hp = new Float64Array(0);
  private max = new Float64Array(0);
  private hit = new Int32Array(0);
  /** The slots filled this frame, to empty them again. */
  private used = new Int32Array(0);
  private nUsed = 0;
  /** Per troop (its index in the engine's list this frame): its slot, or -1 when it is in none. */
  private slotOf = new Int32Array(64);

  /** A new board of `tiles` tiles. */
  size(tiles: number): void {
    const n = tiles * TEAM_N * UNIT_KEYS.length;
    this.cnt = new Int32Array(n);
    this.lead = new Int32Array(n);
    this.hp = new Float64Array(n);
    this.max = new Float64Array(n);
    this.hit = new Int32Array(n);
    this.used = new Int32Array(n);
    this.nUsed = 0;
  }

  /** Counts the troops standing on the board: alive, on a tile, and out of their birth light. */
  count(units: readonly Unit[], tick: number): void {
    if (this.slotOf.length < units.length) this.slotOf = new Int32Array(units.length * 2);
    const cnt = this.cnt, lead = this.lead, slotOf = this.slotOf, nk = UNIT_KEYS.length;
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      const s = (u.tile * TEAM_N + u.team) * nk + KIND[u.type];
      if (!u.alive || u.tile < 0 || s >= cnt.length || unitAge(tick, u.bornT, 0) < BIRTH_MAX) {
        slotOf[i] = -1;
        continue;
      }
      slotOf[i] = s;
      if (cnt[s] === 0) {
        this.used[this.nUsed++] = s;
        lead[s] = u.id;
        this.hp[s] = 0;
        this.max[s] = 0;
        this.hit[s] = u.hitT;
      } else {
        if (u.id < lead[s]!) lead[s] = u.id;
        if (u.hitT > this.hit[s]!) this.hit[s] = u.hitT;
      }
      this.hp[s]! += Math.max(0, u.hp);
      this.max[s]! += u.maxhp;
      cnt[s]!++;
    }
  }

  /** Troop `id`'s part in its squad this frame, index `i` in the list `count` was given: it stands
   *  alone (0), leads a squad of `n` (n), or is drawn by its leader (-1). */
  part(i: number, id: number): number {
    const s = this.slotOf[i]!;
    if (s < 0) return 0;
    const n = this.cnt[s]!;
    if (n < SQUAD_MIN) return 0;
    return this.lead[s] === id ? n : -1;
  }

  /** The health of troop `i`'s whole squad, 0..1, and the tick its squad was last hit: the leader's
   *  bar is the squad's (D312). Only for a troop `part` says leads a squad. */
  squadHp(i: number): number {
    const s = this.slotOf[i]!;
    return this.max[s]! > 0 ? this.hp[s]! / this.max[s]! : 1;
  }
  squadHit(i: number): number {
    return this.hit[this.slotOf[i]!]!;
  }

  /** Empties the slots this frame filled. */
  end(): void {
    for (let i = 0; i < this.nUsed; i++) this.cnt[this.used[i]!] = 0;
    this.nUsed = 0;
  }
}
