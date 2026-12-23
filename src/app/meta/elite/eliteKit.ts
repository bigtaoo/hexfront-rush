// What somebody as far as an elite chapter wears: six pieces of gear, three mounts and the skins, as
// many as a player of the chapter's recommended power has by then (docs/meta/elite.md 9). The rival's
// setup is made with it, and the tuning tool's player's too, so the two bring the same kinds of things.

import { ELITE_ECONOMY as E } from '../core/economy/elite';
import { GEAR_ECONOMY } from '../core/economy/gear';
import { LoadoutDraft, STD_GOLD, type MetaSide } from '../core/loadoutDraft';
import { UNITS_N } from '../core/metaState';
import { gearId } from '../core/reward';
import { APPLY as WEAR, gainsOf } from '../gear/pieces';
import { bonusOf } from '../mounts/bonus';
import { APPLY as OWN, pctOf, rowOf } from '../skins/skinBook';

/** The mounts by the AI's style (ai.ts AI_STYLES index), the main one first (core/economy/mounts.ts kinds). */
const RIDE: readonly (readonly number[])[] = [
  /* balanced */ [3, 0, 4],
  /* builder  */ [0, 5, 3],
  /* warlord  */ [1, 2, 6],
  /* turtle   */ [7, 5, 4],
  /* gambler  */ [2, 6, 3],
];

/** `side` with the kit of `chapter` (0 to 5) on top: percentages add, as in every setup. What the
 *  pieces' affixes are follows `seed`. */
export function wearKit(side: MetaSide, chapter: number, style: number, seed: number): MetaSide {
  const kit = E.kit[chapter]!, d = new LoadoutDraft();
  const { unitHp, unitAtk, castle = 100, income = 100, tower = 100, guard = 100, raze = 100, gold = STD_GOLD, lead: _, ...rest } = side;
  for (let u = 0; u < UNITS_N; u++) d.unit(u, (unitHp?.[u] ?? 100) - 100, (unitAtk?.[u] ?? 100) - 100);
  d.more('castle', castle - 100).more('income', income - 100).more('tower', tower - 100);
  d.more('guard', guard - 100).more('raze', raze - 100).gold(gold - STD_GOLD);
  if (kit.grade >= 0) {
    for (let slot = 0; slot < GEAR_ECONOMY.slots; slot++) {
      const it = { uid: slot + 1, id: gearId(slot, kit.grade), lv: kit.lv, seed: seed + 17 * slot, rolls: 0, aff: [], lock: false };
      for (const g of gainsOf(it)) WEAR[g.stat](d, g);
    }
  }
  kit.mounts.forEach((grade, post) => {
    const b = bonusOf({ id: RIDE[style]![post]!, grade }, post);
    d.all(b.hp / 10, b.atk / 10);
    for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) d.more(k, b[k] / 10);
  });
  for (const id of kit.skins) OWN[rowOf(id).stat](d, pctOf(id, 1));
  return { ...rest, ...d.side() };
}
