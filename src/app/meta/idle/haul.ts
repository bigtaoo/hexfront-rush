// What the mine cart loads in a stretch of time: whole crowns, plans and cards, from the start and
// the end alone, so nothing but "last emptied at" is ever saved.
//
// The rule for what is left over (D396): the goods come at fixed times of the clock, not so long
// after the last claim. A card comes as each second hour of the clock is over, a plan as each
// sixth, a crown each time the rate has made a whole one, counted from the same zero. A stretch
// holds what falls into it, start excluded, end included; so two stretches end to end hold
// exactly what the one over both holds. Claiming often loses nothing and wins nothing.

import { GiftDraw } from '../core/giftDraw';
import { IDLE_ECONOMY as E } from '../core/economy/idle';
import type { Reward } from '../core/reward';

export const HOUR_MS = 3600000;
/** The rate is in thousandths of a crown an hour, a whole number: this many ms make it that many
 *  whole crowns. */
const ROUND_MS = 1000 * HOUR_MS;

/** How many whole times `unit` ms were over in (from, to]. */
const ticks = (from: number, to: number, unit: number): number => Math.floor(to / unit) - Math.floor(from / unit);

/** Whole crowns made in (from, to] at `milli` thousandths of a crown an hour. */
export function crownsIn(from: number, to: number, milli: number): number {
  // counted from the last round before the start: a moment in ms times the rate would be past what
  // a number holds exactly, and a whole round brings whole crowns, so the difference is the same
  const a = from % ROUND_MS, b = a + (to - from);
  return Math.floor((b * milli) / ROUND_MS) - Math.floor((a * milli) / ROUND_MS);
}

/** Several rewards of the same thing as one, in the order they first came. */
export function pack(list: readonly Reward[]): Reward[] {
  const out = new Map<string, Reward>();
  for (const r of list) {
    const key = `${r.k}:${r.id ?? ''}`;
    out.set(key, { ...r, n: r.n + (out.get(key)?.n ?? 0) });
  }
  return [...out.values()];
}

/** What is loaded in (from, to]. The cards are drawn from `seed` one after the other: a longer
 *  stretch from the same start holds the same cards and more. */
export function haul(from: number, to: number, milli: number, seed: number): Reward[] {
  if (to <= from) return [];
  const draw = new GiftDraw(seed), cards: Reward[] = [];
  for (let i = ticks(from, to, E.cardHours * HOUR_MS); i > 0; i--) cards.push({ k: 'card', id: draw.troop(draw.pick(E.cardOdds)), n: 1 });
  const goods: Reward[] = [
    { k: 'crowns', n: crownsIn(from, to, milli) },
    { k: 'plans', n: ticks(from, to, E.planHours * HOUR_MS) },
  ];
  return [...goods.filter((r) => r.n > 0), ...pack(cards)];
}
