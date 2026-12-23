// The talents: the numbers (owner: the `talent` session, phase 4; META-PLAN.md 5.4). A point costs
// nothing but itself and starting over is free, so there is no price in here: only what the tree
// holds and what each point is worth.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.

import type { UnitKey } from '../../../../sim/rules';

/** What each point of a node adds, in whole percent (`gold`: gold at the start; `hours`: hours the
 *  mine cart holds). Whole, because the setup of a match is: half a percent would be a point that
 *  does nothing. `of`: the troops it goes to; all of them when left out. */
export type TalentDoes = 'atk' | 'hp' | 'raze' | 'castle' | 'guard' | 'tower' | 'income' | 'gold' | 'crowns' | 'idle' | 'hours';
export interface TalentNode {
  readonly does: TalentDoes;
  readonly each: number;
  readonly of?: readonly UnitKey[];
}

export const TALENT_ECONOMY = {
  /** Points a commander's level brings, from the second on; how many a node takes. */
  perLevel: 1,
  points: 5,
  /** The nodes of a line, two on each of its tiers; the points the line must hold on the tiers
   *  before it for a tier to open. The last one asks for more than half of all there ever is
   *  (59 points), so a player gets to the end of one line and never of two. */
  nodes: 10,
  gates: [0, 5, 10, 20, 30],
  /** The thirty nodes, tier after tier: node = line x 10 + tier x 2 + place, which is also its place
   *  in the save (MetaState.talent). A node may change what it does; it may not move. */
  tree: [
    // attack: about +10% power with the whole line in it
    [
      { does: 'atk', each: 1, of: ['militia', 'shield'] }, { does: 'raze', each: 4 },
      { does: 'atk', each: 1, of: ['slinger'] }, { does: 'atk', each: 2, of: ['ogre', 'colossus'] },
      { does: 'atk', each: 1, of: ['bowman'] }, { does: 'atk', each: 1, of: ['healer'] },
      { does: 'atk', each: 2, of: ['breaker'] }, { does: 'atk', each: 2, of: ['adept'] },
      { does: 'atk', each: 1 }, { does: 'atk', each: 3, of: ['drake'] },
    ],
    // defence: as much. Walls and guards hardly ever decide a match (docs/meta/calib.md), so they are
    // one node each and the rest is what does: the troops' own hp and the towers
    [
      { does: 'hp', each: 1, of: ['militia', 'shield'] }, { does: 'castle', each: 4 },
      { does: 'hp', each: 1, of: ['slinger'] }, { does: 'guard', each: 5 },
      { does: 'tower', each: 2 }, { does: 'hp', each: 1, of: ['healer'] },
      { does: 'hp', each: 1, of: ['ogre', 'breaker', 'colossus'] }, { does: 'hp', each: 1, of: ['bowman', 'adept', 'drake'] },
      { does: 'hp', each: 1 }, { does: 'tower', each: 3 },
    ],
    // economy: pays outside the matches; in them, more gold to begin with and, at the end of the
    // line, half the power the other two come to
    [
      { does: 'crowns', each: 3 }, { does: 'gold', each: 4 },
      { does: 'idle', each: 2 }, { does: 'hours', each: 1 },
      { does: 'crowns', each: 3 }, { does: 'gold', each: 6 },
      { does: 'idle', each: 3 }, { does: 'crowns', each: 4 },
      { does: 'income', each: 1 }, { does: 'idle', each: 3 },
    ],
  ] satisfies readonly (readonly TalentNode[])[],
  /** The same per point of a line spread over its nodes, for the long simulation, which counts points
   *  and not nodes (scripts/lab/econDepth.ts): attack puts half a line's points into each of its two,
   *  the others a third into each. `unitAtk` and `unitHp` are weighted by each troop's say in a match
   *  (economy/power.ts). Read off the tree; talent.test.ts keeps them to it. */
  attack: { raze: 0.8, unitAtk: 0.46 },
  defence: { castle: 1.2, guard: 1.5, tower: 1.5, unitHp: 0.6 },
  economy: { gold: 3, crowns: 3, idle: 2.4, income: 0.3 },
} as const;
