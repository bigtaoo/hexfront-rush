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
 *  leave is the troops' and the buildings', as RivalLoadout spreads it. With an `income` that is the
 *  side's, whatever its buildings and its gear would make it (campaign.ts ELITE). */
export function eliteLoadout(id: number, power: number, style: number, income = ELITE[id]!.income): MetaSide {
  const seed = 7 * id + 1, chapter = Math.floor(id / STAGES_PER_CHAPTER);
  const at = (p: number): MetaSide => {
    const side = wearKit(RivalLoadout.forPower(p, style, seed), chapter, style, 1000 * seed);
    return income === undefined ? side : { ...side, income };
  };
  let lo = Math.floor(power / 2), hi = income === undefined ? power : 2 * power;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (Power.of(at(mid)) <= power) lo = mid;
    else hi = mid - 1;
  }
  return at(lo);
}

/** The rival's whole side; `loadout` and `income` are the tuning tool's (else the stage's own). */
export function eliteSide(id: number, loadout = ELITE[id]!.loadout, income = ELITE[id]!.income): MetaSide {
  const { rival } = eliteStage(id);
  return joinSide(rival, eliteLoadout(id, loadout, rival.style ?? 0, income))!;
}
