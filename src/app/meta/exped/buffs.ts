// The expedition's six buffs: which three lie face down after a fight won, and what the ones taken
// make of the side the next fights are played with. How strong each is stands in
// core/economy/exped.ts; the save keeps a buff as its place in BUFFS, so the order is for ever.

import { EXPED_ECONOMY as E } from '../core/economy/exped';
import { GiftDraw } from '../core/giftDraw';
import { STD_GOLD, type MetaSide } from '../core/loadoutDraft';
import { UNITS_N } from '../core/metaState';
import { seedOf } from '../core/seed';

export const BUFFS = ['gold', 'army', 'heal', 'guard', 'wreck', 'income'] as const;
export type Buff = (typeof BUFFS)[number];
/** Cards laid out after a fight won. */
export const HAND = 3;

const STD = 100;

/** The three cards after fight `step` of run `n`: three different buffs, the same three every time
 *  they are asked for. With nothing to mend (`castle`, percent) the repair is not among them. */
export function buffHand(salt: number, n: number, step: number, castle: number): number[] {
  const draw = new GiftDraw(seedOf(salt, 'exped.buff', n * 10 + step));
  const odds = BUFFS.map((b) => (b === 'heal' && castle >= STD ? 0 : 1));
  return Array.from({ length: HAND }, () => {
    const i = draw.pick(odds);
    odds[i] = 0;
    return i;
  });
}

/** `side` with the buffs taken so far on top. Percentages add up, as everywhere (loadoutDraft.ts);
 *  the repair is in the carried hp already (ExpedSystem.pick). */
export function buffed(side: MetaSide, taken: readonly number[]): MetaSide {
  const times = (b: Buff): number => taken.filter((i) => BUFFS[i] === b).length * E.buffs[b];
  const out: MetaSide = { ...side };
  const gold = times('gold'), army = times('army'), guard = times('guard'), wreck = times('wreck'), income = times('income');
  if (gold) out.gold = (side.gold ?? STD_GOLD) + gold;
  if (army) out.unitAtk = (side.unitAtk ?? new Array<number>(UNITS_N).fill(STD)).map((v) => v + army);
  if (guard) {
    out.guard = (side.guard ?? STD) + guard;
    out.tower = (side.tower ?? STD) + guard;
  }
  if (wreck) out.raze = (side.raze ?? STD) + wreck;
  if (income) out.income = (side.income ?? STD) + income;
  return out;
}
