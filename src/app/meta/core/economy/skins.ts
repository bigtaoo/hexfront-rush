// Skins and collections: the numbers (owner: the `skins` session, phase 5; META-PLAN.md 5.7).
// Everything here counts by being owned: what is worn is a matter of looks and nothing else, so that
// nobody has to look at a castle they do not like for a percent. Measured: docs/meta/skins.md.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.

/** What a skin or a set raises, for the whole army; percent (`hp`, `atk`: all troops). */
export type SkinStat = 'hp' | 'atk' | 'castle' | 'income' | 'tower' | 'guard' | 'raze';

/** Where a skin's first copy comes from: bought with gems, the season pass's paid level 30 in the
 *  seasons whose number leaves `turn` when divided by `passTurns`, or an arena tier's first reach. */
export type SkinFrom =
  | { readonly by: 'gems'; readonly gems: number }
  | { readonly by: 'pass'; readonly turn: number }
  | { readonly by: 'arena'; readonly rank: number };

export interface SkinRow {
  readonly stat: SkinStat;
  /** What it gives at one star to three, in percent. */
  readonly pct: readonly number[];
  readonly from: SkinFrom;
  /** Gems for one more copy of a skin already owned, whichever way it came: one copy is one star. */
  readonly again: number;
}

/** One percent a star, for every skin alike: the draft puts whole percents into a match, so a star worth
 *  less would be paid for and not be there. Troops and income carry a match and the rest hardly: their
 *  copies cost more instead. */
const PCT = [1, 2, 3];

const LIST: readonly SkinRow[] = [
  // the castles, 0 to 5: autumn, winter, harvest, dragon, ruins, royal
  { stat: 'castle', pct: PCT, from: { by: 'gems', gems: 900 }, again: 600 },
  { stat: 'tower', pct: PCT, from: { by: 'pass', turn: 0 }, again: 600 },
  { stat: 'income', pct: PCT, from: { by: 'pass', turn: 1 }, again: 1000 },
  { stat: 'atk', pct: PCT, from: { by: 'arena', rank: 12 }, again: 1000 },
  { stat: 'raze', pct: PCT, from: { by: 'pass', turn: 2 }, again: 600 },
  { stat: 'hp', pct: PCT, from: { by: 'gems', gems: 2400 }, again: 1000 },
  // the flags, 6 to 9: oak, wolf, sun, crown
  { stat: 'castle', pct: PCT, from: { by: 'gems', gems: 300 }, again: 300 },
  { stat: 'raze', pct: PCT, from: { by: 'arena', rank: 6 }, again: 300 },
  { stat: 'tower', pct: PCT, from: { by: 'gems', gems: 600 }, again: 300 },
  { stat: 'guard', pct: PCT, from: { by: 'arena', rank: 15 }, again: 600 },
];

/** The four sets of three pieces (0 to 11, in this order): masons, kitchen, stable, chapel. */
const SETS: readonly { readonly stat: SkinStat; readonly pct: number }[] = [
  { stat: 'tower', pct: 3 },
  { stat: 'hp', pct: 1 },
  { stat: 'raze', pct: 3 },
  { stat: 'castle', pct: 3 },
];

export const SKINS_ECONOMY = {
  list: LIST,
  /** The most stars there are; the first copy is the first one, every further copy one more. */
  starMax: 3,
  /** Castle skins the pass goes through, one a season. */
  passTurns: 3,
  /** What a copy comes as that no star is left for (from the pass or the arena), in gems. */
  dupGems: 300,
  sets: SETS,
  setSize: 3,
  /** One piece for this many matches won, in any mode that counts. */
  winsPerPiece: 15,
  /** Spare pieces for one that is missing; with all twelve there, crowns for each spare. */
  sparesPerPiece: 3,
  spareCrowns: 200,
} as const;
