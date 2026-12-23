// Rolling a piece's affixes again. The new ones do not replace the old: both are kept, side by side in
// the save, until the player takes one of the two, so a bad roll loses the price of it and nothing else.
// Affixes the player holds on to come through as they are, for gems.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import type { GearItem } from '../core/metaState';
import { gearGrade, type Cost } from '../core/reward';
import { affixCount, codesOf, rollAgain, waiting } from './affixes';
import type { GearBag } from './GearBag';

export class GearReroll {
  constructor(private readonly hub: MetaHub, private readonly bag: GearBag) {}

  /** What a roll costs with `held` affixes held on to. */
  price(it: Pick<GearItem, 'id'>, held: number): Cost[] {
    const stones: Cost = { k: 'forge', n: E.reroll[gearGrade(it.id)] ?? 0 };
    return held ? [stones, { k: 'gems', n: held * E.hold }] : [stones];
  }

  /** The places in `held` that are places of the piece, each once. */
  private sound(it: GearItem, held: readonly number[]): number[] {
    return [...new Set(held)].filter((at) => Number.isInteger(at) && at >= 0 && at < affixCount(it));
  }

  /** Whether it can be rolled at all: it has an affix that is let go, and no choice is still open. */
  can(it: GearItem, held: readonly number[] = []): boolean {
    return !waiting(it) && this.sound(it, held).length < affixCount(it);
  }

  /** Pays and rolls, both in one write. The new affixes wait beside the old until `take`. */
  roll(uid: number, held: readonly number[] = []): boolean {
    const { hub } = this, it = this.bag.find(uid);
    if (!it || !this.can(it, held) || !hub.gate.open('gear')) return false;
    const keep = this.sound(it, held), row = [...codesOf(it), ...rollAgain(it, keep)];
    const paid = hub.wallet.spend(this.price(it, keep.length), 'gear_reroll', () => {
      it.aff = row;
      it.rolls++;
    });
    if (!paid) return false;
    hub.bus.emit('rerolled', { id: it.id });
    hub.track('gear_reroll', { id: it.id, held: keep.length, n: it.rolls });
    return true;
  }

  /** Settles a roll: the new affixes, or the old ones as they were. */
  take(uid: number, fresh: boolean): boolean {
    const { hub } = this, it = this.bag.find(uid), row = it && waiting(it);
    if (!it || !row || !hub.gate.open('gear')) return false;
    it.aff = fresh ? row.map((a) => a.code) : codesOf(it);
    hub.persist();
    this.bag.touched();
    hub.track('gear_reroll_take', { id: it.id, fresh: fresh ? 1 : 0 });
    return true;
  }
}
