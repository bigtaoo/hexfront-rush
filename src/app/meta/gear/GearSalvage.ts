// Taking pieces apart for forging stones, one or many. What was forged into a piece comes back whole, in
// the same write. What is worn or locked never goes; many at once leave out what is better than the piece
// worn as well, so nobody clears away a find they have not looked at.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import { drop } from '../core/drop';
import type { MetaHub } from '../core/metaHub';
import type { GearItem } from '../core/metaState';
import { gearGrade, type Reward } from '../core/reward';
import type { GearBag } from './GearBag';
import type { GearForge } from './GearForge';

export class GearSalvage {
  constructor(private readonly hub: MetaHub, private readonly bag: GearBag, private readonly forge: GearForge) {}

  can(it: GearItem): boolean {
    return !it.lock && !this.bag.isWorn(it);
  }

  /** What goes when all of `grade` are taken apart. */
  spare(grade: number): GearItem[] {
    return this.bag.items().filter((it) => gearGrade(it.id) === grade && this.can(it) && !this.bag.beats(it));
  }

  /** What these pieces come to. */
  value(items: readonly GearItem[]): Reward[] {
    let stones = 0, crowns = 0;
    for (const it of items) {
      const back = this.forge.spent(it.lv);
      stones += E.salvage[gearGrade(it.id)]! + back.stones;
      crowns += back.crowns;
    }
    return [{ k: 'forge' as const, n: stones }, { k: 'crowns' as const, n: crowns }].filter((r) => r.n > 0);
  }

  /** Takes the pieces apart that may go; what they came to, empty when none may. */
  take(uids: readonly number[]): Reward[] {
    const { hub } = this, wanted = new Set(uids);
    const items = this.bag.items().filter((it) => wanted.has(it.uid) && this.can(it));
    if (!items.length || !hub.gate.open('gear')) return [];
    const gone = new Set(items), { gear } = hub.save.meta;
    const got = hub.wallet.grant(this.value(items), 'gear_salvage', () => drop(gear.items, (it) => gone.has(it)));
    hub.bus.emit('salvaged', { n: items.length });
    hub.track('gear_salvage', { n: items.length });
    return got;
  }
}
