// Phase 5's three systems on top of each other (docs/meta/calib.md): six epic pieces forged to the end,
// three mounts and every skin, on a player of three sizes. `v same without`: what all of it is worth to
// one who has everything else already. `v equal power`: against one as strong whose strength is all in
// the troops, which should come out even; where it does not, the number beside the name is wrong.

import { GEAR_ECONOMY } from '../../../src/app/meta/core/economy/gear';
import { MOUNTS_ECONOMY } from '../../../src/app/meta/core/economy/mounts';
import { SKINS_ECONOMY } from '../../../src/app/meta/core/economy/skins';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import type { GearItem } from '../../../src/app/meta/core/metaState';
import { Power } from '../../../src/app/meta/core/power';
import { gearId } from '../../../src/app/meta/core/reward';
import { APPLY, gainsOf } from '../../../src/app/meta/gear/pieces';
import { bonusOf } from '../../../src/app/meta/mounts/bonus';
import { APPLY as SKIN } from '../../../src/app/meta/skins/skinBook';
import { UNIT_KEYS } from '../../../src/sim/rules';
import { checked, type Side } from '../loadoutArg';
import { BUILDS, sideOf } from './builds';
import { versus, type Case } from './calibCase';

export type Gives = (d: LoadoutDraft) => void;
/** How far along each of the three is: a piece's grade and level, the mounts' grade, stars on every skin. */
interface Stage { name: string; grade: number; lv: number; mounts: number; stars: number }

const STAGES: readonly Stage[] = [
  { name: 'all of phase 5', grade: 3, lv: GEAR_ECONOMY.lvMax, mounts: MOUNTS_ECONOMY.gradeMax, stars: SKINS_ECONOMY.starMax },
  { name: 'half of it', grade: 2, lv: 5, mounts: 6, stars: 1 },
];

/** Stag, goat and lizard: the kinds the mounts' own suite mixes. */
const RIDE = [3, 0, 5];

const phase5 = (s: Stage): Gives => (d) => {
  for (let slot = 0; slot < GEAR_ECONOMY.slots; slot++) {
    const it: GearItem = { uid: slot + 1, id: gearId(slot, s.grade), lv: s.lv, seed: 1000 + 17 * slot, rolls: 0, aff: [], lock: false };
    for (const g of gainsOf(it)) APPLY[g.stat](d, g);
  }
  RIDE.forEach((id, post) => {
    const b = bonusOf({ id, grade: s.mounts }, post);
    d.all(b.hp / 10, b.atk / 10);
    for (const k of ['income', 'tower', 'guard', 'raze', 'castle'] as const) d.more(k, b[k] / 10);
  });
  for (const row of SKINS_ECONOMY.list) SKIN[row.stat](d, row.pct[s.stars - 1]!);
  if (s.stars === SKINS_ECONOMY.starMax) for (const set of SKINS_ECONOMY.sets) SKIN[set.stat](d, set.pct);
};

/** `base` with `gives` on top, and `more` percent on every troop with one more on the first `x`. */
export function side(base: Side, gives?: Gives, more = 0, x = 0): MetaSide {
  const d = new LoadoutDraft();
  UNIT_KEYS.forEach((_, i) => {
    const on = more + (i < x ? 1 : 0) - 100;
    d.unit(i, (base.unitHp?.[i] ?? 100) + on, (base.unitAtk?.[i] ?? 100) + on);
  });
  for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) d.more(k, (base[k] ?? 100) - 100);
  d.gold((base.gold ?? 60) - 60);
  gives?.(d);
  return d.side();
}

/** `base` with as much more on the troops as makes it `power`. */
export function upTo(base: Side, power: number): MetaSide {
  let best = side(base);
  for (let more = 0; more < 300; more++) for (let x = 0; x < UNIT_KEYS.length; x++) {
    const s = side(base, undefined, more, x);
    if (Power.of(s) > power) return best;
    best = s;
  }
  return best;
}

const says = (a: MetaSide, b: MetaSide): string => `power ×${(Power.of(a) / Power.of(b)).toFixed(3)}`;

export const stack = (): Case[] => [1000, 1800, 2600].flatMap((at) => STAGES.flatMap((s) => {
  const base = at === 1000 ? {} : sideOf(Power.of, BUILDS.player!, at), a = side(base, phase5(s)), none = side(base), even = upTo(base, Power.of(a));
  const pit = (name: string, b: MetaSide): Case => versus(`${s.name} at ${at} v ${name}, ${says(a, b)}`, checked(a as Side), checked(b as Side));
  return [pit('same without', none), pit('equal power', even)];
}));
