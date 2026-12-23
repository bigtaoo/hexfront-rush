// What a match pays less than its table row: an easy campaign stage won before (D559). The rule is
// the game's own (rewards/MatchPay.ts `easy`), written again because node cannot load that class;
// core/econPay.test.ts holds the two against each other.

import { stagePower } from '../../src/app/meta/commander/stagePower';
import { REWARDS_ECONOMY } from '../../src/app/meta/core/economy/rewards';

/** A campaign stage as the match knows it. */
export interface StageRef { id: number; hard: boolean }

/** Percent of the crowns, and the cards, of a stage won before, for a player of `power`. */
export function againPay(stage: StageRef, won: boolean, power: number): { pct: number; cards: number } {
  const t = REWARDS_ECONOMY.stage, { cards } = won ? REWARDS_ECONOMY.win : REWARDS_ECONOMY.lose;
  const need = stagePower(stage.id, stage.hard), short = t.from * power - 100 * need;
  return {
    pct: short <= 0 ? 100 : Math.max(t.least, 100 - t.less * Math.ceil(short / (10 * power))),
    cards: 100 * need < t.cardsUnder * power ? Math.min(t.cards, cards) : cards,
  };
}
