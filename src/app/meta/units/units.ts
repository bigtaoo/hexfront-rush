// The troops' levels (META-PLAN.md 5.1): a level costs the troop's own cards and crowns, and is hp and
// damage in every match the player's build goes into. The numbers are in core/economy/units.ts.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { Save } from '../../save';
import { UNITS_ECONOMY } from '../core/economy/units';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import { UNIT_LV_MAX } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';

/** What the next level of a troop asks for. */
export interface UnitStep {
  cards: number;
  crowns: number;
}

export class UnitsSystem implements MetaSystem {
  readonly id = 'units';

  constructor(readonly hub: MetaHub) {}

  /** The step up from the level troop `u` has in `save`; null at the top, and for no such troop. */
  next(u: number, save: Save = this.hub.save): UnitStep | null {
    const key = UNIT_KEYS[u], lv = save.meta.unitLv[u];
    if (!key || lv === undefined || lv >= UNIT_LV_MAX) return null;
    const cards = UNITS_ECONOMY.cards[UNITS[key].rarity]?.[lv - 1], crowns = UNITS_ECONOMY.crowns[lv - 1];
    return cards === undefined || crowns === undefined ? null : { cards, crowns };
  }

  /** Whether `save` holds what the next level of `u` asks for. */
  ready(u: number, save: Save = this.hub.save): boolean {
    const step = this.next(u, save), { cards, crowns } = save.meta;
    return !!step && cards[u]! >= step.cards && crowns >= step.crowns;
  }

  /** Pays for the next level of `u` and gives it, both in one write; false when it cannot. */
  upgrade(u: number): boolean {
    const { hub } = this, step = this.next(u);
    if (!step || !hub.gate.open(this.id)) return false;
    const price = [{ k: 'card' as const, id: u, n: step.cards }, { k: 'crowns' as const, n: step.crowns }];
    if (!hub.wallet.spend(price, 'unit_up', () => void hub.save.meta.unitLv[u]!++)) return false;
    const lv = hub.save.meta.unitLv[u]!;
    hub.bus.emit('unitUp', { unit: u, lv });
    hub.track('unit_up', { unit: u, lv });
    return true;
  }

  /** `save` as it would be with troop `u` a level up and nothing paid: to show what a level brings
   *  (Loadout.compile and MetaHub.power read any save). The save itself is left alone. */
  raised(u: number, save: Save = this.hub.save): Save {
    const unitLv = save.meta.unitLv.map((lv, i) => (i === u ? Math.min(UNIT_LV_MAX, lv + 1) : lv));
    return { ...save, meta: { ...save.meta, unitLv } };
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    save.meta.unitLv.forEach((lv, u) => void draft.unit(u, UNITS_ECONOMY.hp * (lv - 1), UNITS_ECONOMY.atk * (lv - 1)));
  }

  /** The troops that can go up a level now. */
  dots(save: Save): number {
    return save.meta.unitLv.filter((_, u) => this.ready(u, save)).length;
  }
}
