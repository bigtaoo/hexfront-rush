// The skins and collections of one simulated player (phase 5). Only econDepth.ts holds one.

import type { Prng } from '../../src/sim/prng';
import type { SkinStat } from '../../src/app/meta/core/economy/skins';
import type { LoadoutDraft } from '../../src/app/meta/core/loadoutDraft';
import { T } from './econTables';

/** Days between two skins or copies a player buys with gems: one now and then, the rest of the gems
 *  goes to the pulls. An assumption, not a measurement. */
const BUY_DAYS = 30;

export class SkinsSim {
  private readonly rng: Prng;
  /** Copies owned, 0: none. */
  readonly copies: number[] = T.skins.list.map(() => 0);
  readonly pieces: number[] = new Array<number>(T.skins.sets.length * T.skins.setSize).fill(0);
  private wins = 0;
  private passTurn = 0;
  private days = 0;

  constructor(rng: Prng) {
    this.rng = rng;
  }

  /** `id` undefined: the season pass's, whichever season it is. Returns the gems it came as. */
  gain(id: number | undefined): number {
    const at = id ?? T.skins.list.findIndex(({ from }) => from.by === 'pass' && from.turn === this.passTurn);
    if (id === undefined) this.passTurn = (this.passTurn + 1) % T.skins.passTurns;
    if (this.copies[at]! >= T.skins.starMax) return T.skins.dupGems;
    this.copies[at]!++;
    return 0;
  }

  win(): void {
    if (++this.wins % T.skins.winsPerPiece) return;
    this.pieces[this.rng.int(this.pieces.length)]!++;
    const lack = this.pieces.indexOf(0);
    let spare = this.pieces.reduce((n, p) => n + Math.max(0, p - 1), 0);
    if (lack < 0 || spare < T.skins.sparesPerPiece) return;
    for (spare = T.skins.sparesPerPiece; spare > 0; spare--) this.pieces[this.pieces.findIndex((p) => p > 1)]!--;
    this.pieces[lack] = 1;
  }

  /** Buys the cheapest there is for gems, once in a while. */
  dayEnd(pay: (gems: number) => boolean): void {
    if (++this.days < BUY_DAYS) return;
    const all = T.skins.list.map((s, id) => ({ id, gems: this.copies[id] ? s.again : s.from.by === 'gems' ? s.from.gems : Infinity }))
      .filter((s) => this.copies[s.id]! < T.skins.starMax && s.gems < Infinity);
    const next = all.sort((a, b) => a.gems - b.gems || a.id - b.id)[0];
    if (!next || !pay(next.gems)) return;
    this.copies[next.id]!++;
    this.days = 0;
  }

  get setsDone(): number {
    return T.skins.sets.filter((_, i) => this.whole(i)).length;
  }

  equip(d: LoadoutDraft): void {
    T.skins.list.forEach((s, id) => {
      if (this.copies[id]) this.raise(d, s.stat, s.pct[this.copies[id]! - 1]!);
    });
    T.skins.sets.forEach((s, i) => {
      if (this.whole(i)) this.raise(d, s.stat, s.pct);
    });
  }

  private whole(i: number): boolean {
    const n = T.skins.setSize;
    return this.pieces.slice(i * n, (i + 1) * n).every((p) => p > 0);
  }

  private raise(d: LoadoutDraft, stat: SkinStat, pct: number): void {
    if (stat === 'hp') d.all(pct);
    else if (stat === 'atk') d.all(0, pct);
    else d.more(stat, pct);
  }
}
