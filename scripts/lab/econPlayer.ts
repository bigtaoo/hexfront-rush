// One simulated player: what they hold, what they have built, how strong that makes them, and how
// they put it to use. The match-independent half of the simulation; econSim.ts plays their days.

import { UNIT_KEYS, UNITS } from '../../src/sim/rules';
import type { Prng } from '../../src/sim/prng';
import { STAGE_COUNT } from '../../src/app/campaign';
import { freshSave } from '../../src/app/save';
import { commanderLevel } from '../../src/app/meta/core/economy/commander';
import { LoadoutDraft, type MetaSide } from '../../src/app/meta/core/loadoutDraft';
import { BUILD_LV_MAX, UNIT_LV_MAX } from '../../src/app/meta/core/metaState';
import { Power } from '../../src/app/meta/core/power';
import type { SystemId } from '../../src/app/meta/core/systems';
import { Depth } from './econDepth';
import { FIELDED } from './econFacts';
import type { Gift } from './econGift';
import { Ledger } from './econLedger';
import type { SimOptions } from './econProfiles';
import { T } from './econTables';
import { reached } from './econUnlocks';

const RAR: readonly number[] = UNIT_KEYS.map((k) => UNITS[k].rarity);
const N = RAR.length;
const row = (n: number, v = 0): number[] => new Array<number>(n).fill(v);
export const mean = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0) / a.length;

export class Player {
  readonly opt: SimOptions;
  readonly rng: Prng;
  readonly books: Ledger;
  readonly depth: Depth;
  day = 1;
  crowns = 0; gems = 0; tickets = 0; plans = 0; medals = 0; xp = 0;
  readonly cards = row(N);
  readonly unitLv = row(N, 1);
  /** Castle, mine, tower, barracks. */
  readonly build = row(4, 1);
  /** The goals met per stage (GOAL_* bits). */
  readonly normal = row(STAGE_COUNT);
  readonly hard = row(STAGE_COUNT);
  readonly elite = row(STAGE_COUNT);
  /** The climb, as the save keeps it: arena/Ladder.ts counts in it. */
  readonly arena = freshSave().meta.arena;
  road = 0;
  private pity = 0;

  constructor(opt: SimOptions, rng: Prng) {
    this.opt = opt;
    this.rng = rng;
    this.books = new Ledger(opt.days);
    this.depth = new Depth(rng);
  }

  get commander(): number {
    return commanderLevel(this.xp);
  }

  /** The small tier now, and the highest ever. */
  get rank(): number {
    return this.arena.rank;
  }
  get best(): number {
    return this.arena.best;
  }

  /** Troop `i`'s rarity. */
  rarity(i: number): number {
    return RAR[i]!;
  }

  get stagesWon(): number {
    return this.normal.filter((g) => g & 1).length;
  }

  open(id: SystemId): boolean {
    return reached(id, this.opt.release, this.stagesWon, this.commander);
  }

  // ---------------- in and out ----------------

  /** What a gift gives; `pct` on its crowns. */
  gain(src: string, list: readonly Gift[], pct = 100): void {
    for (const x of list) {
      const n = x.k === 'crowns' ? Math.round((x.n * pct) / 100) : x.n;
      if (x.k === 'crowns') this.crowns += n;
      else if (x.k === 'gems') this.gems += n;
      else if (x.k === 'ticket') this.tickets += n;
      else if (x.k === 'plans') this.plans += n;
      else if (x.k === 'medal') this.medals += n;
      else if (x.k === 'xp') this.xp += n;
      else if (x.k === 'skin') {
        const gems = this.depth.skins.gain(x.id);
        if (gems) this.gain(src, [{ k: 'gems', n: gems }]);
      } else if (x.k === 'card') {
        this.card(src, x.id ?? (x.rar === undefined ? this.anyTroop() : this.troopOf(x.rar)), n);
        continue;
      } else this.depth.gain(x.k, n, x.id, this.unitLv);
      this.books.add(this.day, x.k, src, n);
    }
  }

  /** Cards of one troop; of one at the top level they are crowns. */
  card(src: string, i: number, n: number): void {
    const r = RAR[i]!;
    this.books.add(this.day, `card${r}`, src, n);
    if (this.unitLv[i]! < UNIT_LV_MAX) this.cards[i]! += n;
    else {
      const c = n * T.units.spare[r]!;
      this.crowns += c;
      this.books.add(this.day, 'crowns', 'spare', c);
    }
  }

  pay(what: string, cost: { crowns?: number; gems?: number; plans?: number; medals?: number }): boolean {
    const { crowns = 0, gems = 0, plans = 0, medals = 0 } = cost;
    if (this.crowns < crowns || this.gems < gems || this.plans < plans || this.medals < medals) return false;
    this.crowns -= crowns;
    this.gems -= gems;
    this.plans -= plans;
    this.medals -= medals;
    this.books.add(this.day, 'crowns', what, -crowns);
    this.books.add(this.day, 'gems', what, -gems);
    this.books.add(this.day, 'plans', what, -plans);
    this.books.add(this.day, 'medal', what, -medals);
    return true;
  }

  /** An index by weight. */
  pick(weights: readonly number[]): number {
    let at = this.rng.int(Math.round(weights.reduce((a, b) => a + b, 0) * 1000));
    for (let i = 0; i < weights.length; i++) if ((at -= Math.round(weights[i]! * 1000)) < 0) return i;
    return weights.length - 1;
  }

  roll(p: number): boolean {
    return this.rng.int(1e6) < p * 1e6;
  }

  troopOf(rar: number): number {
    const of = [...RAR.keys()].filter((i) => RAR[i] === rar);
    return of[this.rng.int(of.length)]!;
  }

  private anyTroop(): number {
    return this.pick(RAR.map((r) => T.rewards.cardWeight[r]! * FIELDED[r]!));
  }

  /** A match's cards: each is of one of the troops that were fielded. */
  matchCards(n: number, src = 'match'): void {
    const out = RAR.map((r) => (this.roll(FIELDED[r]!) ? T.rewards.cardWeight[r]! : 0));
    if (!out.some((w) => w > 0)) out[0] = 1;
    for (let i = 0; i < n; i++) this.card(src, this.pick(out), 1);
  }

  pull(src: string): void {
    this.pity++;
    const r = this.pity >= T.recruit.pity ? 3 : this.pick(T.recruit.odds);
    if (r === 3) this.pity = 0;
    this.card(src, this.troopOf(r), T.recruit.cards[r]!);
  }

  // ---------------- putting it to use ----------------

  /** Pulls with whatever there is, then upgrades, cheapest first, until something is missing. */
  spend(): void {
    if (this.open('recruit')) {
      for (; this.tickets > 0; this.tickets--) {
        this.pull('recruit');
        this.books.add(this.day, 'ticket', 'recruit', -1);
      }
      while (this.gems >= T.recruit.ten && !this.depth.wantsGems(this.open('relics')) && this.pay('recruit', { gems: T.recruit.ten })) {
        for (let i = 0; i < 10; i++) this.pull('recruit');
        this.depth.relicTurn = true;
      }
    }
    while (this.upgrade());
    this.depth.spend(this);
  }

  /** Crowns for the troop's next level. */
  unitCrowns(i: number): number {
    return T.units.crowns[this.unitLv[i]! - 1]!;
  }
  unitCards(i: number): number {
    return T.units.cards[RAR[i]!]![this.unitLv[i]! - 1]!;
  }

  private upgrade(): boolean {
    let cost = Infinity, go: (() => boolean) | null = null;
    if (this.open('units')) {
      for (let i = 0; i < N; i++) {
        if (this.unitLv[i]! >= UNIT_LV_MAX || this.cards[i]! < this.unitCards(i)) continue;
        const crowns = this.unitCrowns(i);
        if (crowns >= cost) continue;
        cost = crowns;
        go = () => {
          if (!this.pay('units', { crowns })) return false;
          this.cards[i]! -= this.unitCards(i);
          this.unitLv[i]!++;
          return true;
        };
      }
    }
    if (this.open('city')) {
      for (let b = 0; b < 4; b++) {
        const lv = this.build[b]!;
        if (lv >= BUILD_LV_MAX || this.plans < T.city.plans[lv - 1]!) continue;
        const crowns = T.city.crowns[lv - 1]!;
        if (crowns >= cost) continue;
        cost = crowns;
        go = () => {
          if (!this.pay('city', { crowns, plans: T.city.plans[lv - 1]! })) return false;
          this.build[b]!++;
          return true;
        };
      }
    }
    return go ? go() : false;
  }

  /** Whether some upgrade lacks only this. */
  waitsFor(what: 'crowns' | 'plans'): boolean {
    const site = this.open('city') && this.build.some((lv) => {
      if (lv >= BUILD_LV_MAX) return false;
      const paid = this.crowns >= T.city.crowns[lv - 1]!, drawn = this.plans >= T.city.plans[lv - 1]!;
      return what === 'crowns' ? drawn && !paid : paid && !drawn;
    });
    if (site || what === 'plans' || !this.open('units')) return site;
    return this.unitLv.some((lv, i) => lv < UNIT_LV_MAX && this.cards[i]! >= this.unitCards(i) && this.crowns < this.unitCrowns(i));
  }

  // ---------------- how strong ----------------

  get power(): number {
    return Power.of(this.side);
  }
  get side(): MetaSide {
    const d = new LoadoutDraft(), c = T.city;
    const at = (lv: number, list: readonly number[], none: number): number => {
      const i = c.steps.filter((s) => lv >= s).length;
      return i ? list[i - 1]! : none;
    };
    this.unitLv.forEach((lv, i) => d.unit(i, T.units.hp * (lv - 1), T.units.atk * (lv - 1)));
    const [castle, mine, tower, camp] = this.build as [number, number, number, number];
    d.more('castle', c.castle.hp * (castle - 1)).more('guard', at(castle, c.castle.guard, 0));
    d.more('income', c.mine.income * (mine - 1)).gold(at(mine, c.mine.gold, 0));
    d.more('tower', c.tower.dmg * (tower - 1)).towers(at(tower, c.tower.towers, 0));
    d.all(c.barracks.hp * (camp - 1), 0).barracks(at(camp, c.barracks.rarity, -1));
    this.depth.equip(d, this);
    return d.side();
  }
}
