// The sim's state as plain data. Entities reference each other by id, never by object, so the
// state serialises as JSON (snapshots) and hashes field by field: every field here is hashed, so
// adding one changes every hash (bump ENGINE_VERSION and the golden hashes when that is meant).

import type { BuildingType, Missile, OfferKind, UnitKey } from './rules';

export type { EngineConfig, SideConfig, SideLoadout, SideSetup } from './setup';

export interface Guard {
  kind: 'guard';
  team: number;
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  hp: number;
  maxhp: number;
  cd: number;
  dead: number;
  respT: number;
  wp: number;
  waitT: number;
  face: number;
  lastHit: number;
  hitT: number;
  aim: number;
  moving: number;
  regen: number;
  /** Hundredths of a point of damage its last blow left over (SidePower); absent, as on a troop and
   *  a tower, unless its side's loadout raises that damage. */
  part?: number;
}

export interface Unit {
  kind: 'unit';
  type: UnitKey;
  team: number;
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  hp: number;
  maxhp: number;
  cd: number;
  alive: number;
  tgt: number;
  retT: number;
  step: number;
  tile: number;
  bar: number;
  hitT: number;
  lungeT: number;
  face: number;
  lane: number;
  bornT: number;
  /** The hurt friend a healer is going to (D261), else 0; 0 for every other troop. */
  mate: number;
  /** Casts a healer has left (D261); once they are spent it only fights. 0 for every other troop. */
  casts: number;
  /** As a guard's: hundredths its last blow or cast left over. */
  part?: number;
  /** The counters of the traits (traitWork.ts), each only on a troop whose side has that trait:
   *  the blows a shield still stops; a bowman's shots since its last pair of arrows, or the
   *  hundredths a slinger's bounces have saved up; and 1 once a drake has got up again, 2 when
   *  its flames have burnt. */
  block?: number;
  shots?: number;
  risen?: number;
}

export interface Building {
  kind: 'bld';
  type: BuildingType;
  team: number;
  id: number;
  tile: number;
  x: number;
  y: number;
  hp: number;
  maxhp: number;
  timer: number;
  cd: number;
  alive: number;
  hitT: number;
  bornT: number;
  /** The troop a barracks trains, '' for other buildings. */
  unit: UnitKey | '';
  rarity: number;
  spawnT: number;
  /** As a guard's: hundredths a tower's last shot left over. */
  part?: number;
  /** Hundredths left over of the damage done TO it by a side with `raze` in its loadout. */
  razePart?: number;
  /** Troops a militia barracks has trained since the last that brought one along; only with the
   *  militia's trait. */
  trained?: number;
}

export type Entity = Guard | Unit | Building;

export interface Projectile {
  x: number;
  y: number;
  px: number;
  py: number;
  tgt: number;
  team: number;
  dmg: number;
  kind: Missile;
  speed: number;
  splash: number;
  bm: number;
  tx: number;
  ty: number;
  life: number;
  /** The damage a slinger's stone does on its bounce; only with that trait. */
  bounce?: number;
}

export interface TeamState {
  gold: number;
  tiles: number;
  units: number;
  built: Record<OfferKind, number>;
  offers: number[];
  /** 1 on each tile this team has flipped (its castle counts), 0 elsewhere: the cards stand on
   *  the tiles next to these. A building that falls closes its tile again. */
  open: number[];
  questIdx: number;
  /** What `built` held for the current quest's kind when it was handed out, so a looped quest
   *  (rules.ts QUEST_LOOP) counts from there. 0 while the match's listed quests run. */
  questBase: number;
  questT: number;
  /** Hundredths of a gold piece an income handicap left over, paid with the next income. */
  incomeCarry: number;
  /** Empty mysteries in a row, for a side with luck (fortune.ts; 0 for a side without). */
  dry: number;
  /** 1 once the side's rescue (fortune.ts, LUCK.rescueHp) is spent. */
  rescued: number;
}

export interface AiState {
  decideT: number;
}

/** How a match ended: 'razed' every building of the loser's down (its castle alone was enough
 *  before D343, when this was 'base'), 'time' the clock, 'forfeit' a side left. */
export type EndReason = 'razed' | 'time' | 'forfeit';
export interface MatchResult {
  winner: number;
  reason: EndReason;
  blue: number;
  red: number;
  tick: number;
}

/** Why a burst of particles happened. The sim names the occasion and the view picks the colour
 *  (renderer.ts BURST_COL): a sim that knows '#fde047' is a sim deciding how the game looks. */
export type BurstKind = 'guard' | 'unit' | 'rubble' | 'gold' | 'claim';

export type SimEventType =
  | 'count' | 'fight' | 'siege' | 'end' | 'quest' | 'income' | 'mapEvent'
  | 'needGold' | 'mysteryNothing' | 'mysteryWin' | 'burst' | 'barracks' | 'built' | 'spawn' | 'dmg'
  | 'guardDown' | 'guardBack' | 'unitDown' | 'bldDown' | 'shoot' | 'melee' | 'ring' | 'hit' | 'heal';

/** What a step tells the view: fixed-point positions and teams, never strings to show. */
export interface SimEvent {
  type: SimEventType;
  team?: number;
  x?: number;
  y?: number;
  n?: number;
  id?: number;
  unit?: UnitKey;
  rarity?: number;
  kind?: string;
  amount?: number;
  /** 矿脉涌动's percent on an income event: 0 unless the side is behind on ground. */
  surge?: number;
  burst?: BurstKind;
  gold?: number;
  reward?: number;
  winner?: number;
  reason?: EndReason;
  blue?: number;
  red?: number;
  a?: number;
  b?: number;
  r?: number;
  /** A mystery's reason (fortune.ts WHY_*): what luck had to do with it. */
  why?: number;
  victim?: number;
  guard?: number;
  /** Where a heal came from (the healer's feet), for the view's thread of light. */
  sx?: number;
  sy?: number;
}

/** Guards fall and come back (dead); troops and buildings are removed (alive). */
export const isDown = (e: Entity): boolean => (e.kind === 'guard' ? !!e.dead : !e.alive);
