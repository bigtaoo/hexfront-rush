// The setup of one match while the systems add to it. Percentages add up and never multiply
// (level +84 and breakthrough +12 and gear +10 make +106), so the order the systems are asked in
// does not matter and no system has to know another; the bounds are put on once, at the end. A
// system only ever adds: there is nothing to read here.

import type { SideSetup } from '../../../sim/setup';
import { TRAIT_MAX } from '../../../sim/traits';
import type { LoadoutSide } from './loadoutSide';
import { UNITS_N } from './metaState';

/** One side as the meta game sets it up; nothing in it is the standard side. */
export type MetaSide = Partial<SideSetup> & LoadoutSide;

export const STD_GOLD = 60;
const STRONG = 400, RAZE = 200;
/** Tiles of `lead` a side gets for what it starts with (D485, D543): gold and a barracks turn into early
 *  tiles, and the rival's comeback would pay for those tiles with more than the gift is worth. The
 *  barracks' share, one tile for so much gold on top, and the most that gold brings. */
const LEAD = { camp: 10, gold: 6.5, goldMax: 8 } as const;

const pct = (add: number, hi: number, lo = 100): number => Math.max(lo, Math.min(hi, Math.round(100 + add)));

export class LoadoutDraft {
  private readonly hp: number[] = new Array<number>(UNITS_N).fill(0);
  private readonly atk: number[] = new Array<number>(UNITS_N).fill(0);
  private readonly add = { tower: 0, guard: 0, raze: 0, castle: 0, income: 0, gold: 0, towers: 0 };
  private readonly steps: number[] = new Array<number>(UNITS_N).fill(0);
  private camp = -1;
  private worn: { id: number; lv: number } | null = null;

  /** One troop (its UNIT_KEYS index): percent more hp and damage. */
  unit(i: number, hp: number, atk: number = hp): this {
    if (i in this.hp) {
      this.hp[i]! += hp;
      this.atk[i]! += atk;
    }
    return this;
  }

  /** One troop's trait at strength `lv`, its breakthroughs so far (0 to 3). Not percentages: the
   *  strongest asked for stands. */
  trait(i: number, lv: number): this {
    if (i in this.steps && lv > this.steps[i]!) this.steps[i] = Math.min(TRAIT_MAX, Math.floor(lv));
    return this;
  }

  /** Every troop: gear, mounts, skins, relics, the barracks. */
  all(hp: number, atk: number = hp): this {
    for (let i = 0; i < UNITS_N; i++) this.unit(i, hp, atk);
    return this;
  }

  /** Percent more: the watchtowers' damage, the guard's hp and damage, damage to buildings, the
   *  castle's hp, the castle's and the mines' payouts. */
  more(what: 'tower' | 'guard' | 'raze' | 'castle' | 'income', percent: number): this {
    this.add[what] += percent;
    return this;
  }

  /** More gold at the start. */
  gold(n: number): this {
    this.add.gold += n;
    return this;
  }

  /** Watchtowers beside the castle from the start. */
  towers(n: number): this {
    this.add.towers += n;
    return this;
  }

  /** A barracks of this rarity (0 to 3) from the start; the best one asked for stands. */
  barracks(rarity: number): this {
    this.camp = Math.max(this.camp, rarity);
    return this;
  }

  /** The relic the sim itself reads (its number and level); one at most. */
  relic(id: number, lv: number): this {
    this.worn = { id, lv };
    return this;
  }

  /** The tiles of `lead` that come with this much gold and a barracks of this rarity (-1: none). */
  static lead(gold: number, camp = -1): number {
    return Math.max(camp >= 0 ? LEAD.camp : 0, Math.min(LEAD.goldMax, Math.ceil((gold - STD_GOLD) / LEAD.gold)));
  }

  /** The finished side, within the channel's bounds (loadoutSide.ts), whole numbers, and with
   *  everything that is standard left out: a player with nothing gets the empty object. */
  side(): MetaSide {
    const out: MetaSide = {};
    const { add } = this;
    const hp = this.hp.map((n) => pct(n, STRONG)), atk = this.atk.map((n) => pct(n, STRONG));
    if (hp.some((n) => n !== 100)) out.unitHp = hp;
    if (atk.some((n) => n !== 100)) out.unitAtk = atk;
    if (this.steps.some((n) => n > 0)) out.trait = this.steps.slice();
    for (const k of ['tower', 'guard', 'raze'] as const) {
      const v = pct(add[k], k === 'raze' ? RAZE : STRONG);
      if (v !== 100) out[k] = v;
    }
    for (const k of ['castle', 'income'] as const) {
      const v = pct(add[k], 1000, 10);
      if (v !== 100) out[k] = v;
    }
    const gold = Math.max(0, Math.min(5000, Math.round(STD_GOLD + add.gold)));
    if (gold !== STD_GOLD) out.gold = gold;
    const towers = Math.max(0, Math.min(3, Math.floor(add.towers)));
    if (towers) out.towers = towers;
    if (this.camp >= 0) out.barracks = Math.min(3, Math.floor(this.camp));
    const lead = LoadoutDraft.lead(gold, this.camp);
    if (lead > 0) out.lead = lead;
    if (this.worn && this.worn.id > 0) {
      out.relic = this.worn.id;
      out.relicLv = this.worn.lv;
    }
    return out;
  }
}
