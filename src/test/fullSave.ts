import { STAGE_COUNT } from '../app/campaign';
import { xpAt } from '../app/meta/core/economy/commander';
import { GEAR_ECONOMY } from '../app/meta/core/economy/gear';
import { MOUNTS_ECONOMY } from '../app/meta/core/economy/mounts';
import { RELICS_ECONOMY } from '../app/meta/core/economy/relics';
import { SKINS_ECONOMY } from '../app/meta/core/economy/skins';
import { BUILD_LV_MAX, BUILDINGS, GEAR_SLOTS, MOUNT_GRID, RELICS_WORN, TALENT_NODES, UNIT_LV_MAX, UNITS_N } from '../app/meta/core/metaState';
import { PIECES_N, SKINS_N } from '../app/meta/core/reward';
import { freshSave, type Save } from '../app/save';

/** A player at the end of every road: all five phases' systems hold the most they can and wear it.
 *  Imports no class that plain Node cannot read: scripts/lab/verify/fullSave.ts prints this one. */
export function fullSave(): Save {
  const s = freshSave(), m = s.meta;
  s.tutorialDone = true;
  m.salt = 7;
  m.welcomed = true;
  s.stages = new Array<number>(STAGE_COUNT).fill(7);
  s.hard = new Array<number>(STAGE_COUNT).fill(7);
  s.wins = 500;
  m.paid.normal = [...s.stages];
  m.paid.hard = [...s.hard];
  m.xp = xpAt(60);
  m.unitLv = new Array<number>(UNITS_N).fill(UNIT_LV_MAX);
  m.build = BUILDINGS.map(() => BUILD_LV_MAX);
  for (let id = 1; id <= RELICS_ECONOMY.n; id++) m.relics.lv[id] = RELICS_ECONOMY.lvMax;
  m.relics.worn = Array.from({ length: RELICS_WORN }, (_, i) => i + 1);
  m.talent = new Array<number>(TALENT_NODES).fill(5);
  m.talentDay = { day: 0, at: [...m.talent] };
  m.ascend = new Array<number>(UNITS_N).fill(7);
  const top = GEAR_ECONOMY.slots * (GEAR_ECONOMY.affixes.length - 1);
  m.gear.items = Array.from({ length: GEAR_SLOTS }, (_, slot) => ({ uid: slot + 1, id: top + slot, lv: GEAR_ECONOMY.lvMax, seed: 11 * (slot + 1), rolls: 0, aff: [], lock: true }));
  m.gear.worn = m.gear.items.map((it) => it.uid);
  m.gear.next = GEAR_SLOTS + 1;
  // as Stable.pack writes a mount
  m.mounts.grid = Array.from({ length: MOUNT_GRID }, (_, i) => 1 + (i % 8) + 8 * (MOUNTS_ECONOMY.gradeMax - 1));
  m.mounts.worn = [1, 2, 3];
  m.mounts.n = 40;
  for (let id = 0; id < SKINS_N; id++) m.skins.stars[id] = SKINS_ECONOMY.starMax;
  // the last castle and the last flag
  m.skins.castle = 6;
  m.skins.flag = 10;
  for (let id = 0; id < PIECES_N; id++) m.pieces[id] = 1;
  return s;
}
