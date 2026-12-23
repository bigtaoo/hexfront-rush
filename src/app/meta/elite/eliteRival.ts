// Who an elite stage is played against: the stage's own conditions (campaign.ts eliteStage) with a
// loadout on top (RivalLoadout), the same one every time: a player who lost knows what to come
// back against.

import { ELITE, STAGE_COUNT, eliteStage } from '../../campaign';
import { ELITE_ECONOMY as E } from '../core/economy/elite';
import type { MetaSide } from '../core/loadoutDraft';
import { RivalLoadout } from '../core/rivalLoadout';
import { joinSide } from '../core/sides';

/** The recommended power, to the nearest ten. */
export const elitePower = (id: number): number => Math.round((E.from + ((E.to - E.from) * id) / (STAGE_COUNT - 1)) / 10) * 10;

/** The rival's whole side; `loadout` is the tuning tool's (its loadout's power, else the stage's own). */
export function eliteSide(id: number, loadout = ELITE[id]!.loadout): MetaSide {
  const { rival } = eliteStage(id);
  return joinSide(rival, RivalLoadout.forPower(loadout, rival.style ?? 0, 7 * id + 1))!;
}
