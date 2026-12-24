// Phases 4 and 5 of one simulated player: relics, talents, breakthroughs, gear, mounts, skins. Kept
// as coarse as those systems' plans still are: what comes in, what it costs, what it adds to the
// match. Only econPlayer.ts holds one.

import { UNIT_KEYS } from '../../src/sim/rules';
import type { Prng } from '../../src/sim/prng';
import type { LoadoutDraft } from '../../src/app/meta/core/loadoutDraft';
import type { RewardKind } from '../../src/app/meta/core/reward';
import type { SystemId } from '../../src/app/meta/core/systems';
import { CLASS_OF } from './econTables4';
import { SkinsSim } from './econSkins';
import { T } from './econTables';

/** What this needs of the player it belongs to. */
export interface Owner {
  readonly unitLv: number[];
  readonly commander: number;
  open(id: SystemId): boolean;
  pay(what: string, cost: { crowns?: number; gems?: number }): boolean;
}

export class Depth {
  private readonly rng: Prng;
  shards = 0;
  forge = 0;
  /** All mounts made into as few as can be, counted in ones of grade 1: two of a grade make the next. */
  herd = 0;
  private nested = false;
  /** The relics were open yesterday: the one they open with has been given. */
  private chest = false;
  /** Relic levels, 0: not owned. */
  readonly relics: number[] = new Array<number>(T.relics.n).fill(0);
  private relicPity = 0;
  /** Which pool the next gems go to: turn about once both are open. */
  relicTurn = false;
  readonly breakcards: number[] = UNIT_KEYS.map(() => 0);
  /** Breakthroughs opened per troop, 0 to 3. */
  readonly ascended: number[] = UNIT_KEYS.map(() => 0);
  /** Per slot: the grade worn (-1 none) and its forged level. */
  readonly gear: { grade: number; lv: number }[] = Array.from({ length: T.gear.slots }, () => ({ grade: -1, lv: 0 }));
  readonly skins: SkinsSim;

  constructor(rng: Prng) {
    this.rng = rng;
    this.skins = new SkinsSim(rng);
  }

  gain(k: RewardKind, n: number, _id: number | undefined, unitLv: readonly number[]): void {
    if (k === 'shard') this.shards += n;
    else if (k === 'forge') this.forge += n;
    else if (k === 'egg') this.hatch(n);
    else if (k === 'breakcard') {
      // the elite stage's troop is known beforehand: the player goes for the one furthest on
      for (let i = 0; i < n; i++) this.breakcards[this.nextBreak(unitLv)]!++;
    }
  }

  private nextBreak(unitLv: readonly number[]): number {
    let at = 0, most = -Infinity;
    this.ascended.forEach((a, i) => {
      const lack = a >= 3 ? -1e6 : T.ascend.cards[a]! - this.breakcards[i]!;
      const score = (lack > 0 ? 1000 : 0) + unitLv[i]! * 10 - a;
      if (a < 3 && score > most) {
        most = score;
        at = i;
      }
    });
    return at;
  }

  /** A piece of gear dropped: worn when it is of a better grade than its slot's, else salvaged. */
  drop(): void {
    const total = T.gear.odds.reduce((a, b) => a + b, 0);
    let at = this.rng.int(total), grade = 0;
    while (at >= T.gear.odds[grade]!) at -= T.gear.odds[grade++]!;
    const slot = this.gear[this.rng.int(this.gear.length)]!;
    if (grade > slot.grade) {
      if (slot.grade >= 0) this.forge += T.gear.salvage[slot.grade]!;
      slot.grade = grade; // the forged level goes with the slot (its stones come back in full, 5.7)
    } else this.forge += T.gear.salvage[grade]!;
  }

  /** Eggs come out: which grade is drawn as in the game. The nests (three, four hours) never hold up
   *  the one or two eggs a day there are. */
  private hatch(n: number): void {
    for (; n > 0; n--) {
      const { eggs } = T.mounts;
      let at = this.rng.int(eggs.reduce((a, e) => a + e.odds, 0)), i = 0;
      while (at >= eggs[i]!.odds) at -= eggs[i++]!.odds;
      this.herd += 2 ** (eggs[i]!.grade - 1);
    }
  }

  /** The relic pool takes the next pile of gems (turn about with the troops' one). */
  wantsGems(open: boolean): boolean {
    return open && this.relicTurn && this.relics.some((lv) => lv < T.relics.lvMax);
  }

  spend(p: Owner): void {
    if (p.open('relics')) {
      if (this.wantsGems(true) && p.pay('relics', { gems: T.relics.one * 10 })) {
        for (let i = 0; i < 10; i++) this.pullRelic();
        this.relicTurn = false;
      }
      for (let i = 0; i < this.relics.length; i++) {
        const lv = this.relics[i]!;
        if (!lv || lv >= T.relics.lvMax || this.shards < T.relics.up[lv - 1]! || !p.pay('relics', { crowns: T.relics.crowns[lv - 1]! })) continue;
        this.shards -= T.relics.up[lv - 1]!;
        this.relics[i]!++;
      }
    }
    if (p.open('ascend')) {
      this.ascended.forEach((a, i) => {
        if (a >= 3 || p.unitLv[i]! < T.ascend.at[a]! || this.breakcards[i]! < T.ascend.cards[a]!) return;
        if (!p.pay('ascend', { crowns: T.ascend.crowns[a]! })) return;
        this.breakcards[i]! -= T.ascend.cards[a]!;
        this.ascended[i]!++;
      });
    }
    if (p.open('gear')) {
      const { a, b } = T.gear.stones, c = T.gear.crowns;
      for (const s of [...this.gear].sort((x, y) => x.lv - y.lv)) {
        const stones = Math.ceil(a + b * s.lv);
        if (s.grade < 0 || s.lv >= T.gear.lvMax || this.forge < stones || !p.pay('gear', { crowns: Math.round(c.a + c.b * s.lv) })) continue;
        this.forge -= stones;
        s.lv++;
      }
    }
  }

  /** A match won: what counts wins. */
  win(p: Owner): void {
    if (p.open('skins')) this.skins.win();
  }

  dayEnd(p: Owner): void {
    if (p.open('mounts') && !this.nested) {
      this.nested = true;
      this.herd += T.mounts.first; // all of grade 1
    }
    if (p.open('relics') && !this.chest) {
      this.chest = true;
      this.gainRelic(T.relics.first - 1);
      this.week();
    }
    if (p.open('skins')) this.skins.dayEnd((gems) => p.pay('skins', { gems }));
  }

  /** The relics' free pulls of a week. */
  week(): void {
    for (let i = 0; this.chest && i < T.relics.freeWeekly; i++) this.pullRelic();
  }

  private pullRelic(): void {
    this.relicPity++;
    if (this.relicPity < T.relics.pity && this.rng.int(100) >= T.relics.odds) {
      this.shards += T.relics.shards;
      return;
    }
    this.relicPity = 0;
    this.gainRelic(this.rng.int(this.relics.length));
  }

  private gainRelic(i: number): void {
    if (this.relics[i]) this.shards += 10; // economy/relics.ts RELIC_DUP_SHARDS
    else this.relics[i] = 1;
  }

  /** The grades of the three that ride, the best first; 0: nobody. */
  get team(): number[] {
    const { gradeMax } = T.mounts, out: number[] = [];
    let left = this.herd;
    for (let i = 0; i < 3; i++) {
      const g = left < 1 ? 0 : Math.min(gradeMax, 1 + Math.floor(Math.log2(left)));
      out.push(g);
      left -= g ? 2 ** (g - 1) : 0;
    }
    return out;
  }

  /** Talent points in each of the three lines: spread evenly, as much as they hold. */
  private line(p: Owner): number {
    return p.open('talent') ? Math.min(T.talent.nodes * T.talent.points, ((p.commander - 1) * T.talent.perLevel) / 3) : 0;
  }

  perks(p: Owner): { crowns: number; idle: number } {
    const n = this.line(p) / 3;
    return { crowns: n * T.talent.economy.crowns, idle: n * T.talent.economy.idle };
  }

  /** Puts all of it into the match's setup. */
  equip(d: LoadoutDraft, p: Owner): void {
    const n = this.line(p);
    if (n > 0) {
      const { attack, defence, economy } = T.talent;
      d.more('raze', (n / 2) * attack.raze).all(0, (n / 2) * attack.unitAtk);
      d.more('castle', (n / 3) * defence.castle).more('guard', (n / 3) * defence.guard).more('tower', (n / 3) * defence.tower);
      d.gold((n / 3) * economy.gold).all((n / 3) * defence.unitHp, 0).more('income', (n / 3) * economy.income);
    }
    if (p.open('ascend')) {
      UNIT_KEYS.forEach((_, i) => {
        const of = p.unitLv.filter((_lv, j) => CLASS_OF[j] === CLASS_OF[i]);
        const all = Math.min(...of);
        d.unit(i, this.ascended[i]! * T.ascend.worth + (T.ascend.pct[T.ascend.at.filter((lv) => all >= lv).length - 1] ?? 0));
      });
    }
    if (p.open('relics')) {
      const best = Math.max(...this.relics); // one goes along, the second place is not open (D490)
      if (best) d.relic(1, best);
    }
    if (p.open('gear')) d.all(this.gear.reduce((sum, s) => sum + (s.grade < 0 ? 0 : T.gear.grade[s.grade]! + s.lv * T.gear.perLevel), 0));
    if (p.open('mounts')) {
      const m = T.mounts;
      d.all(this.team.reduce((sum, g, i) => sum + (g ? (m.full * m.curve[g - 1]! * (i ? m.helper : 100)) / 1e4 : 0), 0));
    }
    if (p.open('skins')) this.skins.equip(d);
  }
}
