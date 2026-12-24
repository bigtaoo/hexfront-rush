// One save's season pass, read: the level, what each track pays at it and what waits. It changes
// nothing; pass.ts does. The three tracks: `free` is everybody's, `paid` comes with the advanced
// pass, both at levels 1 to 30; `top` is the supreme pass's own, the ten levels past the last one,
// which the levels it jumps ahead run on into (so buying it late, or finishing anyway, loses none).

import type { Save } from '../../save';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import type { Gift } from '../core/gift';
import { GiftDraw } from '../core/giftDraw';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { isFull, passSkin } from '../skins/skinBook';

export type Track = 'free' | 'paid' | 'top';
export const TRACKS: readonly Track[] = ['free', 'paid', 'top'];
/** The pass held, as the save has it: none, the advanced one, the supreme one. */
export const FREE = 0, GOLD = 1, KING = 2;
/** Where a reward stands: taken, to be taken now, not reached yet, or (reached or not) not bought. */
export type PassState = 'taken' | 'ready' | 'locked' | 'shut';
export interface Step {
  track: Track;
  lv: number;
}

export class PassBook {
  /** `skins`: whether this version has skins to put on (the gate's word, pass.ts).
   *  `mounts`: whether the player has them, so that the rows' eggs stand (economy/pass.ts).
   *  `unsold`: whether there is no way to pay here, so that the season's skin is on the free side. Whoever
   *  holds a pass all the same has it on the paid one. */
  constructor(private readonly save: Save, private readonly skins = false, private readonly mounts = false, private readonly unsold = false) {}

  get tier(): number {
    return this.save.meta.pass.tier;
  }

  /** The last level of the pass held. */
  get top(): number {
    return P.levels + (this.tier >= KING ? P.jump : 0);
  }

  get level(): number {
    return Math.min(this.top, Math.floor(this.save.meta.pass.xp / P.activity));
  }

  /** The activity gathered towards the next level; all of it at the last one. */
  get into(): number {
    return this.level >= this.top ? P.activity : this.save.meta.pass.xp % P.activity;
  }

  owns(track: Track): boolean {
    return this.tier >= TRACKS.indexOf(track);
  }

  /** The levels a track pays at, first and last. */
  static span(track: Track): [number, number] {
    return track === 'top' ? [P.levels + 1, P.levels + P.jump] : [1, P.levels];
  }

  state(track: Track, lv: number): PassState {
    if (this.save.meta.pass[track].includes(lv)) return 'taken';
    if (!this.owns(track)) return 'shut';
    return lv <= this.level ? 'ready' : 'locked';
  }

  /** What a level pays, its cards' troops drawn: the same for the same save and season however
   *  often asked, so the track shows what the button gives. */
  reward(track: Track, lv: number): Reward[] {
    const { mounts } = this;
    const list = track === 'free' ? P.free(lv, mounts, this.unsold && this.tier === FREE) : track === 'paid' ? P.paid(lv, mounts) : P.free(lv - P.levels, mounts);
    const { salt, pass } = this.save.meta;
    return new GiftDraw(seedOf(salt, `pass_${track}`, Math.max(0, pass.season) * 100 + lv)).out(list.map((x) => this.real(x)));
  }

  /** Everything reached and not taken, by level. */
  waits(): Step[] {
    const out: Step[] = [];
    for (let lv = 1; lv <= this.level; lv++) {
      for (const track of TRACKS) {
        const [from, to] = PassBook.span(track);
        if (lv >= from && lv <= to && this.state(track, lv) === 'ready') out.push({ track, lv });
      }
    }
    return out;
  }

  /** The table's castle skin as the player can have it: the season's own, one copy (the first is the
   *  skin, the next ones stars); gems where no star is left for it, and in a version without skins. */
  private real(x: Gift): Gift {
    if (x.k !== 'skin') return x;
    const id = passSkin(this.save.meta.pass.season);
    return this.skins && !isFull(this.save, id) ? { ...x, id } : { k: 'gems', n: P.skinGems * x.n };
  }
}
