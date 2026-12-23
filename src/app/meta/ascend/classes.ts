// The four classes of troops and who is in them (core/economy/ascend.ts), by the troops' numbers.

import { UNIT_KEYS } from '../../../sim/rules';
import { ASCEND_ECONOMY } from '../core/economy/ascend';

export type ClassId = keyof typeof ASCEND_ECONOMY.classes;

export const CLASS_IDS = Object.keys(ASCEND_ECONOMY.classes) as ClassId[];

const HAS: Record<ClassId, readonly string[]> = ASCEND_ECONOMY.classes;
const MEMBERS = Object.fromEntries(CLASS_IDS.map((c) => [c, UNIT_KEYS.flatMap((k, u) => (HAS[c].includes(k) ? [u] : []))])) as Record<ClassId, number[]>;

/** The troops of a class. */
export const membersOf = (c: ClassId): readonly number[] => MEMBERS[c];

/** The class of troop `u`. */
export const classOf = (u: number): ClassId => CLASS_IDS.find((c) => MEMBERS[c].includes(u))!;
