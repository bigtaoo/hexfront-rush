// What a match pays (META-PLAN.md 7.1, D400): crowns, experience, and cards of the troops that were
// in it. Rules over the table (core/economy/rewards.ts) and the save; nothing is given here.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { GOAL_WIN } from '../../campaign';
import { stagePower } from '../commander/stagePower';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import { g } from '../core/gift';
import { GiftDraw } from '../core/giftDraw';
import type { MatchDone } from '../core/metaBus';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';

/** Small tiers in a big one (META-PLAN.md 4.1): the arena's crowns go by the big one. To be read from
 *  tierTable.ts once that has it (META-FIX-PLAN.md 2.3). */
const SMALL_TIERS = 3;

/** Why a match paid less than its table row, for the line on the results; `need` and `mine` are the two
 *  numbers the stage's card shows (the recommended power and the player's own). */
export type Less =
  | { why: 'stage'; pct: number; cards: number; need: number; mine: number }
  | { why: 'online' };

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

  /** What every match pays, as match number `n` (save.meta.loots before it), cut by `less`. */
  items(e: MatchDone, n: number, less: Less | null = this.less(e)): Reward[] {
    const base = this.full(e) ? REWARDS_ECONOMY.win : REWARDS_ECONOMY.lose, xp: Reward = { k: 'xp', n: base.xp };
    if (less?.why === 'online') return [xp];
    const crowns = Math.round((base.crowns * (less?.pct ?? this.percent(e)) * (100 + this.hub.perks().crowns)) / 10_000);
    return [{ k: 'crowns', n: crowns }, xp, ...this.cards(e, less?.cards ?? base.cards, n)];
  }

  /** What cuts the match's pay; null: nothing does. Asked before the match is paid. */
  less(e: MatchDone): Less | null {
    if (e.mode === 'online') return this.onlinePaid() < REWARDS_ECONOMY.onlineDaily ? null : { why: 'online' };
    return e.mode === 'stage' && e.kind.kind === 'stage' ? this.easy(e, e.kind.id, !!e.kind.hard) : null;
  }

  /** Online matches paid in full today; another day's count is none. */
  onlinePaid(): number {
    const { online } = this.hub.save.meta;
    return online.day === this.hub.clock.dayKey ? online.n : 0;
  }

  /** A stage already won and below the player's power (D559). Not one still to be won: a new player is
   *  stronger than all of the first chapters ask for, and playing on must pay whole. Won is what the
   *  commander has paid the win of (meta.paid), noted after this match has been paid; the stars
   *  themselves (save.stages) hold this match's already. */
  private easy(e: MatchDone, id: number, hard: boolean): Less | null {
    const { hub } = this, t = REWARDS_ECONOMY.stage;
    if (!((hub.save.meta.paid[hard ? 'hard' : 'normal'][id] ?? 0) & GOAL_WIN)) return null;
    const need = stagePower(id, hard), mine = hub.power();
    // whole numbers: 0.9 of one's power is not to fall to either side by a rounding
    const short = t.from * mine - 100 * need;
    if (short <= 0) return null;
    const base = this.full(e) ? REWARDS_ECONOMY.win : REWARDS_ECONOMY.lose;
    return {
      why: 'stage', need, mine,
      pct: Math.max(t.least, 100 - t.less * Math.ceil(short / (10 * mine))),
      cards: 100 * need < t.cardsUnder * mine ? Math.min(t.cards, base.cards) : base.cards,
    };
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
