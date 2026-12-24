// Who an elite stage is played against: the stage's own conditions (campaign.ts eliteStage) with a
// loadout on top (RivalLoadout), the same one every time: a player who lost knows what to come
// back against.

import { ELITE, STAGE_COUNT, STAGES_PER_CHAPTER, eliteStage } from '../../campaign';
import { ELITE_ECONOMY as E } from '../core/economy/elite';
import type { MetaSide } from '../core/loadoutDraft';
import { Power } from '../core/power';
import { RivalLoadout } from '../core/rivalLoadout';
import { joinSide } from '../core/sides';
import { wearKit } from './eliteKit';

/** The recommended power, to the nearest ten. */
export const elitePower = (id: number): number => Math.round((E.from + ((E.to - E.from) * id) / (STAGE_COUNT - 1)) / 10) * 10;

/** A loadout of `power` in all, the chapter's gear, mounts and skins counted in (eliteKit.ts): what they
 *  leave is the troops' and the buildings', as RivalLoadout spreads it. */
export function eliteLoadout(id: number, power: number, style: number): MetaSide {
  const seed = 7 * id + 1, chapter = Math.floor(id / STAGES_PER_CHAPTER);
  const at = (p: number): MetaSide => wearKit(RivalLoadout.forPower(p, style, seed), chapter, style, 1000 * seed);
  let lo = Math.floor(power / 2), hi = power;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (Power.of(at(mid)) <= power) lo = mid;
    else hi = mid - 1;
  }
  return at(lo);
}

/** The rival's whole side; `loadout` is the tuning tool's (its loadout's power, else the stage's own). */
export function eliteSide(id: number, loadout = ELITE[id]!.loadout): MetaSide {
  const { rival } = eliteStage(id);
  return joinSide(rival, eliteLoadout(id, loadout, rival.style ?? 0))!;
}
