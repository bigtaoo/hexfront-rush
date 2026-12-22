// Breakthroughs and the class bonuses (META-PLAN.md 5.5). At levels 5, 10 and 15 a troop's own
// breakthrough cards and crowns open one more tier of its trait (what a trait does is the sim's:
// docs/meta/engine-2.md), always the lowest one still closed. And a class all of whose troops have
// come to those levels is stronger as a whole; that needs no breakthrough and costs nothing. The
// numbers are in core/economy/ascend.ts.

import { UNIT_KEYS } from '../../../sim/rules';
import type { Save } from '../../save';
import { ASCEND_ECONOMY } from '../core/economy/ascend';
import { COUNT_MAX } from '../core/fields';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost, Reward } from '../core/reward';
import { CLASS_IDS, classOf, membersOf, type ClassId } from './classes';

export const TIERS = ASCEND_ECONOMY.at.length;

/** What the next breakthrough of a troop asks for. */
export interface AscendStep {
  /** Which one it is: 1 to 3. */
  tier: number;
  /** The level the troop has to be at. */
  at: number;
  cards: number;
  crowns: number;
}

/** How far a class is: its bonus, and the way to the next one. */
export interface ClassState {
  /** Percent more hp and damage for its troops now. */
  pct: number;
  /** The level all of them have to come to next, what it brings, and how many are there; null: no more. */
  next: { at: number; pct: number; have: number } | null;
  /** How many troops are in it. */
  of: number;
}

/** The draft of an engine that knows the traits (v44); on an older one the method is not there. */
type TraitDraft = LoadoutDraft & { trait?(i: number, lv: number): unknown };

export class AscendSystem implements MetaSystem {
  readonly id = 'ascend';

  constructor(readonly hub: MetaHub) {}

  /** How many breakthroughs troop `u` has made in `save`. The bits are set lowest first, so one with a
   *  gap under it was never bought and does not count. */
  done(u: number, save: Save = this.hub.save): number {
    const bits = save.meta.ascend[u] ?? 0;
    let n = 0;
    while (n < TIERS && bits & (1 << n)) n++;
    return n;
  }

  /** The next breakthrough of `u`; null after the last, and for no such troop. */
  next(u: number, save: Save = this.hub.save): AscendStep | null {
    const n = this.done(u, save), { at, cards, crowns } = ASCEND_ECONOMY;
    return UNIT_KEYS[u] && n < TIERS ? { tier: n + 1, at: at[n]!, cards: cards[n]!, crowns: crowns[n]! } : null;
  }

  /** Whether `u` has the level for its next breakthrough. */
  grown(u: number, save: Save = this.hub.save): boolean {
    const step = this.next(u, save);
    return !!step && save.meta.unitLv[u]! >= step.at;
  }

  /** Whether `save` holds all the next breakthrough of `u` asks for, the level included. */
  ready(u: number, save: Save = this.hub.save): boolean {
    const step = this.next(u, save);
    return !!step && this.grown(u, save) && this.hub.wallet.has(this.price(u, step), save);
  }

  private price(u: number, step: AscendStep): Cost[] {
    return [{ k: 'breakcard', id: u, n: step.cards }, { k: 'crowns', n: step.crowns }];
  }

  /** The crowns a breakthrough card of `u` is worth in `save`: 0 while one can still use it. */
  spare(u: number, save: Save = this.hub.save): number {
    return UNIT_KEYS[u] && !this.next(u, save) ? ASCEND_ECONOMY.spare : 0;
  }

  /** What a reward comes as: the breakthrough cards of a troop past its last breakthrough are crowns. */
  arrives(save: Save, r: Reward): Reward {
    const each = r.k === 'breakcard' ? this.spare(r.id ?? -1, save) : 0;
    return each ? { k: 'crowns', n: Math.min(COUNT_MAX, r.n * each) } : r;
  }

  /** Changes the cards left over after the last one. Paid out from inside the spending, so no written
   *  save has the cards gone and the crowns not there. */
  private trade(u: number): void {
    const { wallet, save } = this.hub, n = wallet.count('breakcard', u);
    if (!n || !this.spare(u)) return;
    const card = { k: 'breakcard' as const, id: u, n };
    wallet.spend(card, 'ascend_spare', () => void wallet.grant(this.arrives(save, card), 'ascend_spare'));
  }

  /** `meta.ascend[u]` with `n` breakthroughs made; also for a trial of what one would bring. */
  static bits(n: number): number {
    return (1 << n) - 1;
  }

  /** Pays for the next breakthrough of `u` and gives it, both in one write; false when it cannot. */
  ascend(u: number): boolean {
    const { hub } = this, step = this.next(u);
    if (!step || !this.grown(u) || !hub.gate.open(this.id)) return false;
    const paid = hub.wallet.spend(this.price(u, step), 'ascend', () => {
      hub.save.meta.ascend[u] = AscendSystem.bits(step.tier);
      this.trade(u);
    });
    if (!paid) return false;
    hub.bus.emit('ascended', { unit: u, tier: step.tier });
    hub.track('ascend', { unit: u, tier: step.tier });
    return true;
  }

  /** How far class `c` is in `save`. */
  classState(c: ClassId, save: Save = this.hub.save): ClassState {
    const { at, pct } = ASCEND_ECONOMY, lv = membersOf(c).map((u) => save.meta.unitLv[u] ?? 1);
    const n = at.filter((need) => lv.every((x) => x >= need)).length;
    return {
      pct: pct[n - 1] ?? 0,
      next: n < at.length ? { at: at[n]!, pct: pct[n]!, have: lv.filter((x) => x >= at[n]!).length } : null,
      of: lv.length,
    };
  }

  /** Both stand on the troops' levels: where those do not count yet, neither do they. */
  contribute(save: Save, draft: LoadoutDraft): void {
    if (!this.hub.gate.open('units', save)) return;
    const pct = new Map(CLASS_IDS.map((c) => [c, this.classState(c, save).pct]));
    UNIT_KEYS.forEach((key, u) => {
      const n = this.done(u, save), plain = (ASCEND_ECONOMY.plain as readonly string[]).includes(key);
      draft.unit(u, pct.get(classOf(u))! + (plain ? n * ASCEND_ECONOMY.worth : 0));
      if (n && !plain) (draft as TraitDraft).trait?.(u, n);
    });
  }

  /** The troops that can make a breakthrough now. */
  dots(save: Save): number {
    return UNIT_KEYS.filter((_, u) => this.ready(u, save)).length;
  }
}
