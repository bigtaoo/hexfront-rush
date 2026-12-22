import type { SideSetup } from '../../../sim/setup';
import { SKIRMISH } from '../../campaign';
import type { MetaSide } from '../core/loadoutDraft';
import { Power } from '../core/power';
import { RIVAL_STYLES, RivalLoadout } from '../core/rivalLoadout';

const LAST = SKIRMISH.length - 1;

/** The strength of the last difficulty as it stands, by the same count as the player's power: read
 *  off its setup, so it moves with the weights. Measured too: sides of this power won 182 of
 *  400 matches against it (docs/meta/commander.md), so the change of rival is no jump. */
export const topPower = (): number => Power.of(SKIRMISH[LAST]!);

/** The rival of the quick match's last difficulty for a player whose side is `mine`: one of the same
 *  power with the difficulty's own AI, its style and best troops by the match's seed. null while the
 *  difficulty as it stands is at least as strong, and on every other difficulty. */
export function topRival(difficulty: number, mine: MetaSide, seed: number): (Partial<SideSetup> & { skill: number }) | null {
  const power = Power.of(mine);
  if (difficulty !== LAST || power <= topPower()) return null;
  return { ...RivalLoadout.forPower(power, (seed >>> 0) % RIVAL_STYLES, seed), skill: SKIRMISH[LAST]!.skill };
}
