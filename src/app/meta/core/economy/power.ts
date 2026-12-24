// What each part of a setup is worth in power, the one integer the player sees beside their name.
// Measured by `calib` (docs/meta/calib.md): the troops, the castle and the income on engine 43, in
// 16,000 matches between random setups, fitted, then the whole formula played again; the rest on
// engine 44, each as its own lines below say. A side 5% stronger wins at most 58%, one 20%
// stronger at most 75%, whatever either grew by (`calib finalgrown`, D589, D609). The standard side
// is STANDARD, and the parts multiply: each one's multiplier is raised to its weight here, so a
// weight of 1 means 10% more of it is 10% more power, and an edge of one ratio is worth the same win
// rate at every level.
//
// The castle and what stands from the start hardly move the win rate between two AIs, so their
// weights are small. The castle's measured 0.00 +- 0.02 and is 0.05 here for the player's sake: an
// upgrade that costs plans has to show in the number (3% over a full castle). The tower's, the
// guard's and the raze's are from engine 44, where phase 5 and the relics raise them far (`calib
// factors`, 6,000 matches, docs/meta/fix/calib-2.md): 0.152 +- 0.032, 0.040 +- 0.020, 0.112 +- 0.026.

export const POWER = {
  STANDARD: 1000,
  /** The troops together; each one's say in them, in UNIT_KEYS order; and hp's share of a troop's
   *  strength, the rest being its damage's. */
  units: 1.45,
  say: [4.5, 8.5, 3, 4, 4.5, 2, 1.5, 3, 1.5, 1],
  hpShare: 0.45,
  castle: 0.05, income: 1, tower: 0.15, guard: 0.04, raze: 0.11,
  /** Things there from the start, each a share of the whole: per 10 gold, per watchtower, for a
   *  barracks of each rarity. Gold and barracks come with the `lead` LoadoutDraft gives them, and
   *  were measured with it (`calib gifts`, D543), so it is counted here and not on its own: alone
   *  the gifts are worth a little more than this, in a top city a little less. No build reaches
   *  the last rarity; it is a guess. */
  gold10: 0.0035, towers: 0.005, barracks: [0.01, 0.012, 0.04, 0.055],
  /** Shares of the whole too, measured on engine 44 (docs/meta/engine-2.md, 6,000 matches a round):
   *  one breakthrough of each troop, in UNIT_KEYS order; the banner itself, and each level of it
   *  past the first. The other relics work through the fields above and count there. */
  trait: [0.02, 0.018, 0.012, 0.018, 0.03, 0.01, 0.022, 0.008, 0.004, 0.005],
  banner: 0.018, bannerLv: 0.003,
} as const;
