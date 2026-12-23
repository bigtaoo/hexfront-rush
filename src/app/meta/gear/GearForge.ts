// Forging: stones and crowns lift what a slot's own stat gives. Only what is worn is forged, and the
// level moves on to whatever is worn there next (GearBag.ts).

import type { Save } from '../../save';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import type { Cost } from '../core/reward';
import type { GearBag } from './GearBag';
import { forgeLevel } from './pieces';

export interface ForgeStep {
  stones: number;
  crowns: number;
}

export class GearForge {
  constructor(private readonly hub: MetaHub, private readonly bag: GearBag) {}

  /** What the level after `lv` costs. */
  step(lv: number): ForgeStep {
    return { stones: Math.ceil(E.stones.a + E.stones.b * lv), crowns: Math.round(E.crowns.a + E.crowns.b * lv) };
  }

  /** The next level of what `slot` wears; null at the top, and with nothing worn. */
  next(slot: number, save: Save = this.hub.save): ForgeStep | null {
    const it = this.bag.worn(slot, save);
    return it && forgeLevel(it) < E.lvMax ? this.step(forgeLevel(it)) : null;
  }

  price(step: ForgeStep): Cost[] {
    return [{ k: 'forge', n: step.stones }, { k: 'crowns', n: step.crowns }];
  }

  ready(slot: number, save: Save = this.hub.save): boolean {
    const step = this.next(slot, save);
    return !!step && this.hub.wallet.has(this.price(step), save);
  }

  /** Whether anything worn can go up now. */
  any(save: Save = this.hub.save): boolean {
    return E.does.some((_, slot) => this.ready(slot, save));
  }

  /** Pays for the next level and gives it, both in one write; false when it cannot. */
  forge(slot: number): boolean {
    const { hub } = this, it = this.bag.worn(slot), step = this.next(slot);
    if (!it || !step || !hub.gate.open('gear')) return false;
    const lv = forgeLevel(it) + 1;
    if (!hub.wallet.spend(this.price(step), 'gear_forge', () => void (it.lv = lv))) return false;
    hub.bus.emit('forged', { id: it.id, lv });
    hub.track('gear_forge', { id: it.id, lv });
    return true;
  }

  /** All that a piece of level `lv` has had put into it. */
  spent(lv: number): ForgeStep {
    const sum = { stones: 0, crowns: 0 };
    for (let i = 0; i < Math.min(E.lvMax, lv); i++) {
      const step = this.step(i);
      sum.stones += step.stones;
      sum.crowns += step.crowns;
    }
    return sum;
  }
}
