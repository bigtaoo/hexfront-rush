// What a match pays (META-PLAN.md 7.1, D400): crowns, experience, and cards of the troops that were
// in it. Rules over the table (core/economy/rewards.ts) and the save; nothing is given here.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import { g } from '../core/gift';
import { GiftDraw } from '../core/giftDraw';
import type { MatchDone } from '../core/metaBus';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';

/** Small tiers in a big one (META-PLAN.md 4.1): the arena's crowns go by the big one. */
const SMALL_TIERS = 3;

export class MatchPay {
  constructor(private readonly hub: MetaHub) {}

  /** The match pays at all. The tutorial does not: its reward is one of a kind and the commander's to
   *  give, with the first stage's clear. */
  pays(e: MatchDone): boolean {
    return e.mode !== 'tutorial' && !(e.mode === 'online' && e.secs < REWARDS_ECONOMY.onlineMinSecs);
  }

  /** The win brings what only a win against the computer brings: the reward cards, the day's first win. */
  full(e: MatchDone): boolean {
    return e.won && e.mode !== 'online' && this.pays(e);
  }

  /** What every match pays, as match number `n` (save.meta.loots before it). */
  items(e: MatchDone, n: number): Reward[] {
    const base = this.full(e) ? REWARDS_ECONOMY.win : REWARDS_ECONOMY.lose;
    const crowns = Math.round((base.crowns * this.percent(e) * (100 + this.hub.perks().crowns)) / 10_000);
    return [{ k: 'crowns', n: crowns }, { k: 'xp', n: base.xp }, ...this.cards(e, base.cards, n)];
  }

  /** Percent of the table's crowns: the quick match's difficulty, the arena's big tier. */
  private percent({ mode }: MatchDone): number {
    const { save } = this.hub, { quickPct, arenaPct } = REWARDS_ECONOMY;
    if (mode === 'quick') return quickPct[save.skirmish] ?? 100;
    if (mode === 'arena') return arenaPct[Math.min(arenaPct.length - 1, Math.floor(save.meta.arena.rank / SMALL_TIERS))]!;
    return 100;
  }

  /** `count` cards, each of a troop that was in the match, the common ones oftener. A match with none of
   *  one's own on the field (lost before the first barracks) pays common troops' cards. */
  private cards(e: MatchDone, count: number, n: number): Reward[] {
    const weights = UNIT_KEYS.map((k) => (e.units[k] ? REWARDS_ECONOMY.cardWeight[UNITS[k].rarity]! : 0));
    const draw = new GiftDraw(seedOf(this.hub.save.meta.salt, 'match', n), weights);
    const none = !weights.some((w) => w > 0);
    const got = new Map<number, number>();
    for (const c of draw.out(Array.from({ length: count }, () => (none ? g('card', 1, 0) : g('card', 1))))) got.set(c.id!, (got.get(c.id!) ?? 0) + 1);
    return [...got].sort(([a], [b]) => a - b).map(([id, k]) => ({ k: 'card', id, n: k }));
  }
}
