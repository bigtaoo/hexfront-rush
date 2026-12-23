// Talent points the way a player who follows one line puts them in.

import { TALENT_ECONOMY as E } from '../../../src/app/meta/core/economy/talent';
import { SPOTS } from '../../../src/app/meta/talent/talentTree';

/** `n` points down line `l`, every node filled before the next. */
export const down = (l: number, n: number): number[] =>
  SPOTS.map((s) => (s.line === l ? Math.max(0, Math.min(E.points, n - (s.at % E.nodes) * E.points)) : 0));
