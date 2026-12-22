// The rival a match of the meta game's is played against: its side, as the sim gets it, and who it
// is, for the versus screen and the results (MatchLaunch.meta, matchLaunch.ts).

import type { MetaSide } from './loadoutDraft';

export interface MetaRival extends MetaSide {
  name: string;
  /** Its avatar frame's id; 0: the plain one. */
  frame: number;
  /** Its commander's level. */
  commander: number;
  /** Power.of its side, as shown. */
  power: number;
  /** Its small tier (tierTable.ts); -1 where tiers mean nothing. */
  tier: number;
}

/** The part of a rival the match is played with. */
export function rivalSide(r: MetaRival): MetaSide {
  const { name, frame, commander, power, tier, ...side } = r;
  return side;
}
