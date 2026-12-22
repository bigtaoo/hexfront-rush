// From a table's gifts to the rewards the wallet takes: which troop "a common card" is of. The draw
// comes from a seed (seed.ts), so the same gift asked for twice is of the same troop: a row can show
// what a button is about to give.

import { Prng } from '../../../sim/prng';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { Gift } from './gift';
import type { Reward } from './reward';

const RARITY: readonly number[] = UNIT_KEYS.map((k) => UNITS[k].rarity);

export class GiftDraw {
  private readonly rng: Prng;

  /** `weights`: how often each troop (UNIT_KEYS order, whole numbers) comes where a gift names
   *  neither troop nor rarity, a match's fielded ones for example; all alike when left out or all 0. */
  constructor(seed: number, private readonly weights: readonly number[] = []) {
    this.rng = new Prng(seed);
  }

  /** The gifts as rewards, in their order. All the cards of one gift are of one troop. */
  out(list: readonly Gift[]): Reward[] {
    return list.map(({ rar, ...x }) => ((x.k === 'card' || x.k === 'breakcard') && x.id === undefined ? { ...x, id: this.troop(rar) } : x));
  }

  /** A troop's index: any of that rarity alike, or any by the weights. */
  troop(rar?: number): number {
    if (rar === undefined) return this.pick(this.weights.some((w) => w > 0) ? this.weights : RARITY.map(() => 1));
    return this.pick(RARITY.map((r) => (r === rar ? 1 : 0)));
  }

  /** An index, by whole-number weights: the odds of a rarity, what lies under a card. */
  pick(weights: readonly number[]): number {
    let at = this.rng.int(weights.reduce((a, b) => a + b, 0));
    for (let i = 0; i < weights.length; i++) if ((at -= weights[i]!) < 0) return i;
    return 0;
  }
}
