// Two sides with breakthroughs and relics drawn at random (docs/meta/engine-2.md): every trait at
// 0 to 3 (mostly the ends), the banner on one side out of two at any level, and the fields the other relics work
// through, each on its own. Troops are alike on both sides, so what decides is what is measured.

import { Prng } from '../../../src/sim/prng';
import { UNIT_KEYS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';
import { drawn, type Case } from './calibCase';

/** As far as a relic at its last level goes (core/economy/relics.ts). */
const GOLD = 180, GUARD = 100, RAZE = 50;
/** How often a trait is at each strength: mostly none or all of it, which says the most a match. */
const STEPS = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3];

function side(rng: Prng, base: number): Side {
  const out: Side = { trait: UNIT_KEYS.map(() => STEPS[rng.int(STEPS.length)]!) };
  if (base !== 100) Object.assign(out, { unitHp: UNIT_KEYS.map(() => base), unitAtk: UNIT_KEYS.map(() => base) });
  if (rng.int(2)) Object.assign(out, { relic: 1, relicLv: 1 + rng.int(10) });
  out.gold = 60 + rng.int(GOLD + 1);
  out.guard = 100 + rng.int(GUARD + 1);
  out.raze = 100 + rng.int(RAZE + 1);
  if (rng.int(2)) out.barracks = rng.int(4);
  return out;
}

/** `rules` names the traits' numbers the matches are played with: tables that change are other matches. */
export const grownCase = (name: string, base: number, salt: number, rules: string): Case =>
  drawn(name, `grown3-${name}-${rules}`, (i) => {
    const rng = new Prng((salt + i * 104729) >>> 0);
    return { a: side(rng, base), b: side(rng, base) };
  });
