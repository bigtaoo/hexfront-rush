// The troops' levels (META-PLAN.md 5.1): a level costs the troop's own cards and crowns, and is hp and
// damage in every match the player's build goes into. The numbers are in core/economy/units.ts.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { Save } from '../../save';
import { UNITS_ECONOMY } from '../core/economy/units';
import { COUNT_MAX } from '../core/fields';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import { UNIT_LV_MAX } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost, Reward } from '../core/reward';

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
    const step = this.next(u, save);
    return !!step && this.hub.wallet.has(this.price(u, step), save);
  }

  private price(u: number, step: UnitStep): Cost[] {
    return [{ k: 'card', id: u, n: step.cards }, { k: 'crowns', n: step.crowns }];
  }

  /** The crowns a card of troop `u` is worth in `save`: 0 while it still has levels to buy with it. */
  spare(u: number, save: Save = this.hub.save): number {
    const key = UNIT_KEYS[u];
    return key && save.meta.unitLv[u]! >= UNIT_LV_MAX ? UNITS_ECONOMY.spare[UNITS[key].rarity]! : 0;
  }

  /** What a reward comes as: the cards of a troop at the top level are crowns, all else is itself.
   *  Who gives cards need not ask about levels. */
  arrives(save: Save, r: Reward): Reward {
    const each = r.k === 'card' ? this.spare(r.id ?? -1, save) : 0;
    return each ? { k: 'crowns', n: Math.min(COUNT_MAX, r.n * each) } : r;
  }

  /** Changes the cards left over at the top level. Paid out from inside the spending, so there is no
   *  written save with the cards gone and the crowns not there. */
  private trade(u: number): void {
    const { wallet, save } = this.hub, n = wallet.count('card', u);
    if (!n || !this.spare(u)) return;
    const card = { k: 'card' as const, id: u, n };
    wallet.spend(card, 'unit_spare', () => void wallet.grant(this.arrives(save, card), 'unit_spare'));
  }

  /** Pays for the next level of `u` and gives it, both in one write; false when it cannot. */
  upgrade(u: number): boolean {
    const { hub } = this, step = this.next(u);
    if (!step || !hub.gate.open(this.id)) return false;
    const paid = hub.wallet.spend(this.price(u, step), 'unit_up', () => {
      hub.save.meta.unitLv[u]!++;
      this.trade(u);
    });
    if (!paid) return false;
    const lv = hub.save.meta.unitLv[u]!;
    hub.bus.emit('unitUp', { unit: u, lv });
    hub.track('unit_up', { unit: u, lv });
    return true;
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    save.meta.unitLv.forEach((lv, u) => void draft.unit(u, UNITS_ECONOMY.hp * (lv - 1), UNITS_ECONOMY.atk * (lv - 1)));
  }

  /** The troops that can go up a level now. */
  dots(save: Save): number {
    return save.meta.unitLv.filter((_, u) => this.ready(u, save)).length;
  }
}
