// The numbers the simulation plays with, one entry per system. A field of the game's own table
// (src/app/meta/core/economy/<id>.ts) is taken as soon as it is there; what is still missing comes
// from the proposal (econTables1.ts to econTables5.ts). So a system session that moves a table over
// with the same field names changes nothing here. One that names or shapes a field otherwise maps
// it in REAL below, one line. `npm run econ -- tables` prints where each number is from.

import { ARENA_ECONOMY } from '../../src/app/meta/core/economy/arena';
import { ASCEND_ECONOMY } from '../../src/app/meta/core/economy/ascend';
import { CITY_ECONOMY } from '../../src/app/meta/core/economy/city';
import { ELITE_ECONOMY } from '../../src/app/meta/core/economy/elite';
import { EXPED_ECONOMY } from '../../src/app/meta/core/economy/exped';
import { IDLE_ECONOMY } from '../../src/app/meta/core/economy/idle';
import { MOUNTS_ECONOMY } from '../../src/app/meta/core/economy/mounts';
import { PASS_ECONOMY } from '../../src/app/meta/core/economy/pass';
import { RECRUIT_ECONOMY } from '../../src/app/meta/core/economy/recruit';
import { REWARDS_ECONOMY } from '../../src/app/meta/core/economy/rewards';
import { SHOP_ECONOMY } from '../../src/app/meta/core/economy/shop';
import { SKINS_ECONOMY } from '../../src/app/meta/core/economy/skins';
import { TALENT_ECONOMY } from '../../src/app/meta/core/economy/talent';
import { TASKS_ECONOMY } from '../../src/app/meta/core/economy/tasks';
import { UNITS_ECONOMY } from '../../src/app/meta/core/economy/units';
import * as commander from '../../src/app/meta/core/economy/commander';
import * as gear from '../../src/app/meta/core/economy/gear';
import * as relics from '../../src/app/meta/core/economy/relics';
import { CITY_P, COMMANDER_P, IDLE_P, RECRUIT_P, REWARDS_P, UNITS_P } from './econTables1';
import { ARENA_P, EXPED_P, TASKS_P } from './econTables2';
import { PASS_P, SHOP_P } from './econTables3';
import { ASCEND_P, ELITE_P, RELICS_P, TALENT_P } from './econTables4';
import { GEAR_P, MOUNTS_P, SKINS_P } from './econTables5';

const PROPOSED = {
  units: UNITS_P, city: CITY_P, recruit: RECRUIT_P, idle: IDLE_P, rewards: REWARDS_P, commander: COMMANDER_P,
  arena: ARENA_P, exped: EXPED_P, tasks: TASKS_P,
  shop: SHOP_P, pass: PASS_P,
  relics: RELICS_P, talent: TALENT_P, ascend: ASCEND_P, elite: ELITE_P,
  gear: GEAR_P, mounts: MOUNTS_P, skins: SKINS_P,
};
export type TableId = keyof typeof PROPOSED;
type Tables = typeof PROPOSED;

/** The game's own tables. Three of the files have no <ID>_ECONOMY yet: once they do it is found. */
const own = (m: object, name: string): object => ((m as Record<string, unknown>)[name] as object | undefined) ?? {};
const REAL: Record<TableId, object> = {
  units: UNITS_ECONOMY, city: CITY_ECONOMY, recruit: RECRUIT_ECONOMY, idle: IDLE_ECONOMY, rewards: REWARDS_ECONOMY,
  commander: own(commander, 'COMMANDER_ECONOMY'),
  arena: ARENA_ECONOMY, exped: EXPED_ECONOMY, tasks: TASKS_ECONOMY,
  shop: SHOP_ECONOMY, pass: PASS_ECONOMY,
  relics: own(relics, 'RELICS_ECONOMY'), talent: TALENT_ECONOMY, ascend: ASCEND_ECONOMY, elite: ELITE_ECONOMY,
  gear: own(gear, 'GEAR_ECONOMY'), mounts: MOUNTS_ECONOMY, skins: SKINS_ECONOMY,
};

const kind = (x: unknown): string => (Array.isArray(x) ? 'list' : typeof x);

/** The proposal's fields, each replaced by the real table's when that has it in the same shape. */
export function merged<T extends object>(proposal: T, real: object): { table: T; real: string[]; proposed: string[]; odd: string[] } {
  const table = { ...proposal } as Record<string, unknown>;
  const src = real as Record<string, unknown>;
  const out = { real: [] as string[], proposed: [] as string[], odd: [] as string[] };
  for (const k of Object.keys(table)) {
    if (!(k in src)) out.proposed.push(k);
    else if (kind(src[k]) !== kind(table[k])) out.odd.push(k);
    else {
      table[k] = src[k];
      out.real.push(k);
    }
  }
  return { table: table as T, ...out };
}

export const TABLE_IDS = Object.keys(PROPOSED) as TableId[];
const all = Object.fromEntries(TABLE_IDS.map((id) => [id, merged(PROPOSED[id], REAL[id])])) as { [K in TableId]: ReturnType<typeof merged<Tables[K]>> };

export const T = Object.fromEntries(TABLE_IDS.map((id) => [id, all[id].table])) as Tables;

/** Per system, which fields are the game's own, which the proposal's, which the game has in a shape
 *  this does not know (they need a line in REAL), and the game's fields the proposal has not. */
export const SOURCES = TABLE_IDS.map((id) => ({
  id, filled: Object.keys(REAL[id]).length > 0, real: all[id].real, proposed: all[id].proposed, odd: all[id].odd,
  extra: Object.entries(REAL[id]).filter(([k]) => !(k in PROPOSED[id])),
}));
export type Source = (typeof SOURCES)[number];
