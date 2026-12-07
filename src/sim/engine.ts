// Deterministic lockstep simulation for Hexfront Rush.
//
// Contract (after Holy Kicker's engine): the whole match is a pure function of
// (config, command stream). step(cmds) advances exactly one tick of 1/TICK_RATE s; state is
// integers only (fixed point, ticks, ids); randomness comes from named Prng streams; nothing
// reads the clock, the DOM or Math.random. Two machines that feed the same commands at the
// same ticks compute the same hash() at every tick, which is what online lockstep, replays,
// snapshots and the golden tests rely on. Entities reference each other by id, never by object,
// so the state serialises as plain data. The sim emits events (with fixed-point positions and
// teams) and the view decides what to draw or play: no effects, strings or audio live here.
//
// The class holds the state and the step; each system is a class of its own file, built with the
// engine and kept on it as a readonly field, and they reach each other through it
// (e.combat.damage(...)): Economy (economy.ts: gold, map events, quests, buying), Claims
// (claims.ts: tiles changing hands, the cards on offer), Combat (combat.ts: buildings, damage,
// claiming tiles), CastleGuard (guard.ts), Troops (troops.ts: marching, separation),
// Projectiles (projectiles.ts), AiPlayer (ai.ts), Paths (path.ts: the BFS) and UnitDebug
// (unitDebug.ts, read-only). They hold only the engine and scratch buffers: every bit of state
// that is hashed or snapshotted lives here, in the fields below.

import { AiPlayer } from './ai';
import { Claims } from './claims';
import { CardLayout } from './cardLayout';
import { Combat } from './combat';
import { Economy } from './economy';
import { Fortune } from './fortune';
import { ticks, TICK_RATE } from './fixed';
import { hashState } from './hash';
import { NTILES, worldToTile } from './hex';
import { distanceField, Paths } from './path';
import type { Cmd, PackedCmd } from './input';
import { baseTile, generateMap, type ThemeKey, type Tile } from './map';
import { Prng, streamSeed } from './prng';
import { makeConfig, type ConfigInput, type SideSetup } from './setup';
import {
  BLD_RADIUS, BUILD, ENGINE_VERSION, enemyOf, GUARD, INTRO_TICKS, SIEGE, siegeLevel,
  PHASE_END, PHASE_INTRO, PHASE_PLAY, TEAM_BLUE, TEAM_NONE, TEAM_RED, TEAMS, UNITS, UNITS_BY_RARITY,
  type BuildingType, type UnitKey,
} from './rules';
import { Projectiles } from './projectiles';
import { REPLAY_CHECK_EVERY, type Replay } from './replay';
import { Troops } from './troops';
import { UnitDebug, type CrowdProbe } from './unitDebug';
import { CastleGuard, guardSpots, type GuardSpots } from './guard';
import {
  isDown, type AiState, type Building, type EndReason, type EngineConfig, type Entity, type Guard, type MatchResult,
  type Projectile, type SimEvent, type SimEventType, type TeamState, type Unit,
} from './types';

const RNG_KEYS = ['offer', 'loot', 'unit', 'ai1', 'ai2', 'quest', 'guard1', 'guard2'] as const;
type RngKey = (typeof RNG_KEYS)[number];

/** Every mutable field of the engine, as plain data (JSON-safe once copied). */
export interface EngineState {
  v: number;
  config: EngineConfig;
  tick: number;
  phase: number;
  introT: number;
  playT: number;
  /** Ticks of the opening hold so far; present only in a config with a hold (setup.ts hold). */
  held?: number;
  /** The opening hold is over for good; present only in a config with a hold. */
  holdOver?: boolean;
  lastCount: number;
  nextId: number;
  result: MatchResult | null;
  tiles: { owner: number[]; bld: number[]; rubble: number[]; event: number[] };
  guards: Guard[];
  units: Unit[];
  blds: Building[];
  projs: Projectile[];
  team: TeamState[];
  ai: AiState[];
  quests: number[];
  rng: Record<RngKey, number>;
}

export class Engine {
  readonly config: EngineConfig;
  readonly tiles: Tile[];
  readonly themeKey: ThemeKey;
  /** Per team, each tile's walking distance to that team's castle (static). */
  readonly flow: (Int16Array | null)[];
  /** Per team, where the guard may wander around its castle, and how much it likes each (static). */
  readonly spots: (GuardSpots | null)[];
  /** The cards each team finds on each tile (static, from the seed: cardLayout.ts). */
  readonly layout: CardLayout;
  /** Shortest walks between tiles, on the static map (path.ts). */
  readonly paths: Paths;
  rng: Record<RngKey, Prng>;
  tick = 0;
  phase = PHASE_INTRO;
  introT = INTRO_TICKS;
  /** Ticks of play so far (no clock runs down: a match ends when a castle falls). */
  playT = 0;
  /** Ticks the opening hold has lasted (config.hold): play went on, the clock did not. */
  held = 0;
  /** The opening hold has let go and will not come back (config.hold): set the first tick it
   *  does not hold, so blue's troops dying off cannot freeze red again. */
  holdOver = false;
  /** The side the opening hold keeps still this tick, else TEAM_NONE. Worked out from the state at
   *  the top of each tick of play (holding), so it is not state of its own. */
  holdTeam = TEAM_NONE;
  lastCount = 4;
  nextId = 1;
  result: MatchResult | null = null;
  units: Unit[] = [];
  blds: Building[] = [];
  projs: Projectile[] = [];
  events: SimEvent[] = [];
  /** id -> entity; lookup only, never walked (rebuilt on restore). */
  ents = new Map<number, Entity>();
  team: TeamState[] = [];
  guards: Guard[] = [];
  questList: number[];
  ai: AiState[];
  /** Checkpoint hashes a replay stores (recordChecks); not part of the state. */
  checks: [number, number][] = [];
  /** What the crowd did to each troop this tick, written only while someone looks (the replay's
   *  debug overlay, `npm run replay`: unitDebug.ts). Never read by the sim and not part of the
   *  state, so it is neither hashed nor snapshotted; a restored engine starts without one. */
  probe: CrowdProbe | null = null;

  /** Ticks of play before the siege (config.siege). */
  readonly siegeAt: number;
  /** Ticks of play the match may last (config.limit): then the tiles decide. */
  readonly limitAt: number;

  // The systems: no state of their own (see the header). Field initialisers, so they exist before
  // the constructor body, which already claims tiles and deals cards.
  readonly claims = new Claims(this);
  readonly economy = new Economy(this);
  readonly fortune = new Fortune(this);
  readonly combat = new Combat(this);
  readonly castleGuard = new CastleGuard(this);
  readonly troops = new Troops(this);
  readonly projectiles = new Projectiles(this);
  readonly aiPlayer = new AiPlayer(this);
  readonly unitDebug = new UnitDebug(this);

  /** config: the seed, which teams the built-in AI drives, and each side's setup (setup.ts). */
  constructor(config: ConfigInput) {
    this.config = makeConfig(config);
    this.siegeAt = ticks(this.config.siege);
    this.limitAt = ticks(this.config.limit);
    const seed = this.config.seed;
    const m = generateMap(seed);
    this.tiles = m.tiles;
    this.paths = new Paths(this.tiles);
    this.themeKey = m.themeKey;
    this.flow = [null, distanceField(this.tiles, baseTile(TEAM_BLUE)), distanceField(this.tiles, baseTile(TEAM_RED))];
    this.spots = [null, guardSpots(this.tiles, TEAM_BLUE), guardSpots(this.tiles, TEAM_RED)];
    this.layout = new CardLayout(this.tiles, seed, [-1, this.config.blue.luck, this.config.red.luck]);
    for (const t of this.tiles) t.event = this.layout.event[t.i];
    this.rng = {
      offer: new Prng(streamSeed(seed, 2)), loot: new Prng(streamSeed(seed, 3)),
      unit: new Prng(streamSeed(seed, 4)),
      ai1: new Prng(streamSeed(seed, 6)), ai2: new Prng(streamSeed(seed, 7)),
      quest: new Prng(streamSeed(seed, 8)),
      guard1: new Prng(streamSeed(seed, 9)), guard2: new Prng(streamSeed(seed, 10)),
    };
    this.team = [null as unknown as TeamState];
    for (let k = 0; k < TEAMS.length; k++) {
      this.team.push({
        gold: this.setupOf(TEAMS[k]!).gold, tiles: 0, units: 0, built: { mine: 0, tower: 0, barracks: 0, mystery: 0 },
        offers: new Array<number>(NTILES).fill(-1), open: new Array<number>(NTILES).fill(0), questIdx: 0, questBase: 0, questT: -1000, incomeCarry: 0, dry: 0, rescued: 0,
      });
    }
    for (const t of TEAMS) {
      const b = this.addBuilding(t, 'base', baseTile(t), null);
      b.hp = b.maxhp = Math.max(1, Math.trunc((b.maxhp * this.setupOf(t).castle) / 100));
    }
    this.guards = [null as unknown as Guard, this.makeGuard(TEAM_BLUE), this.makeGuard(TEAM_RED)];
    for (const t of TEAMS) this.startBuildings(t);
    for (const t of TEAMS) this.claims.recomputeOffers(t);

    // quests: one shuffled list for both teams, so neither side gets an easier run
    const qs = [0, 1, 2, 3];
    for (let i = qs.length - 1; i > 0; i--) {
      const j = this.rng.quest.int(i + 1);
      const k = qs[i];
      qs[i] = qs[j];
      qs[j] = k;
    }
    this.questList = qs.slice(0, 3);
    this.ai = [null as unknown as AiState, { decideT: 0 }, { decideT: 0 }];
    this.countTiles();
  }

  // ---------- state: hash, snapshot, restore ----------
  /** Every mutable field, as plain data. Static map data is rebuilt from the seed instead. */
  stateOf(): EngineState {
    const owner: number[] = new Array(NTILES), bld: number[] = new Array(NTILES);
    const rubble: number[] = new Array(NTILES), event: number[] = new Array(NTILES);
    for (let i = 0; i < NTILES; i++) {
      const t = this.tiles[i];
      owner[i] = t.owner;
      bld[i] = t.bld;
      rubble[i] = t.rubble;
      event[i] = t.event;
    }
    const r = this.rng;
    return {
      v: ENGINE_VERSION, config: this.config, tick: this.tick, phase: this.phase, introT: this.introT,
      playT: this.playT, ...(this.config.hold ? { held: this.held, holdOver: this.holdOver } : {}), lastCount: this.lastCount,
      nextId: this.nextId, result: this.result,
      tiles: { owner, bld, rubble, event },
      guards: [this.guards[1], this.guards[2]], units: this.units, blds: this.blds, projs: this.projs,
      team: [this.team[1], this.team[2]], ai: [this.ai[1], this.ai[2]], quests: this.questList,
      rng: {
        offer: r.offer.peek(), loot: r.loot.peek(), unit: r.unit.peek(),
        ai1: r.ai1.peek(), ai2: r.ai2.peek(), quest: r.quest.peek(), guard1: r.guard1.peek(), guard2: r.guard2.peek(),
      },
    };
  }

  hash(): number {
    return hashState(this.stateOf());
  }

  /** A deep, JSON-safe copy of the state: survives postMessage, storage and the wire. */
  snapshot(): EngineState {
    return JSON.parse(JSON.stringify(this.stateOf())) as EngineState;
  }

  static restore(snap: EngineState): Engine {
    if (snap.v !== ENGINE_VERSION) throw new Error(`snapshot from engine v${snap.v}, this is v${ENGINE_VERSION}`);
    const s = JSON.parse(JSON.stringify(snap)) as EngineState;
    const e = new Engine(s.config);
    e.tick = s.tick; e.phase = s.phase; e.introT = s.introT; e.playT = s.playT; e.held = s.held ?? 0; e.holdOver = s.holdOver ?? false; e.lastCount = s.lastCount;
    e.nextId = s.nextId; e.result = s.result;
    for (let i = 0; i < NTILES; i++) {
      const t = e.tiles[i];
      t.owner = s.tiles.owner[i]; t.bld = s.tiles.bld[i]; t.rubble = s.tiles.rubble[i]; t.event = s.tiles.event[i];
    }
    e.guards = [null as unknown as Guard, s.guards[0], s.guards[1]];
    e.units = s.units;
    e.blds = s.blds;
    e.projs = s.projs;
    e.team = [null as unknown as TeamState, s.team[0], s.team[1]];
    e.ai = [null as unknown as AiState, s.ai[0], s.ai[1]];
    e.questList = s.quests;
    for (const k of RNG_KEYS) e.rng[k] = Prng.resume(s.rng[k]);
    e.ents = new Map();
    for (const t of TEAMS) e.ents.set(e.guards[t].id, e.guards[t]);
    for (const u of e.units) e.ents.set(u.id, u);
    for (const b of e.blds) e.ents.set(b.id, b);
    e.events = [];
    return e;
  }

  // ---------- helpers ----------
  emit(type: SimEventType, data?: Omit<SimEvent, 'type'>): void {
    const ev = (data || {}) as SimEvent;
    ev.type = type;
    this.events.push(ev);
  }
  tileAt(x: number, y: number): Tile | null {
    const i = worldToTile(x, y);
    return i < 0 ? null : this.tiles[i];
  }
  passable(i: number): boolean {
    return i >= 0 && !this.tiles[i].obst;
  }
  /** The live entity with this id, or null (gone or dead). */
  live(id: number): Entity | null {
    if (!id) return null;
    const e = this.ents.get(id);
    if (!e) return null;
    return isDown(e) ? null : e;
  }
  ent(id: number): Entity | null {
    return id ? this.ents.get(id) || null : null;
  }
  elapsed(): number {
    return this.playT;
  }
  /** Ticks since the fight started, the opening hold's included: the time a person has spent in
   *  play, where elapsed() is the match clock's. The same outside the tutorial. */
  playedTicks(): number {
    return this.playT + this.held;
  }
  /** Whether the opening hold (config.hold) keeps red still this tick: it lasts until blue has
   *  built a barracks, or has a unit of any kind on the board (a mystery squad, a map event's
   *  troops: anything that can march on a red that may not answer), or the hold's seconds are
   *  spent, whichever is first; and once over it never comes back (holdOver). */
  holding(): boolean {
    const h = this.config.hold;
    if (!h || this.holdOver || this.held >= ticks(h) || this.team[TEAM_BLUE].built.barracks > 0) return false;
    for (const u of this.units) if (u.alive && u.team === TEAM_BLUE) return false;
    return true;
  }
  radiusOf(e: Entity): number {
    return e.kind === 'guard' ? GUARD.radius : e.kind === 'bld' ? BLD_RADIUS : UNITS[e.type].size;
  }
  setupOf(team: number): SideSetup {
    return team === TEAM_BLUE ? this.config.blue : this.config.red;
  }
  /** The siege steps so far (0 before it). */
  siegeLevel(): number {
    return siegeLevel(this.playT, this.siegeAt);
  }
  rngAi(team: number): Prng {
    return team === TEAM_BLUE ? this.rng.ai1 : this.rng.ai2;
  }
  rngGuard(team: number): Prng {
    return team === TEAM_BLUE ? this.rng.guard1 : this.rng.guard2;
  }

  makeGuard(team: number): Guard {
    const spots = this.spots[team]!;
    const st = this.tiles[spots.start];
    const g: Guard = {
      kind: 'guard', team, id: this.nextId++, x: st.x, y: st.y, px: st.x, py: st.y, hp: GUARD.hp, maxhp: GUARD.hp,
      cd: 0, dead: 0, respT: 0, wp: spots.start, waitT: 0, face: team === TEAM_BLUE ? -1 : 1,
      lastHit: -1000, hitT: -1000, aim: 0, moving: 0, regen: 0,
    };
    this.ents.set(g.id, g);
    return g;
  }

  addBuilding(team: number, type: BuildingType, ti: number, barracks: { unit: UnitKey; rarity: number } | null): Building {
    const t = this.tiles[ti];
    const def = BUILD[type];
    const b: Building = {
      kind: 'bld', type, team, id: this.nextId++, tile: ti, x: t.x, y: t.y, hp: def.hp, maxhp: def.hp,
      timer: 0, cd: 0, alive: 1, hitT: -1000, bornT: this.tick,
      unit: barracks ? barracks.unit : '', rarity: barracks ? barracks.rarity : -1,
      spawnT: barracks ? ticks(1.5) : 0,
    };
    t.bld = b.id;
    this.team[team].open[ti] = 1;
    t.rubble = 0;
    t.owner = team;
    this.claims.claimAround(team, ti);
    this.blds.push(b);
    this.ents.set(b.id, b);
    return b;
  }

  /** What the side's setup puts next to its castle from the start: a barracks, then towers, each
   *  on the free neighbour nearest the enemy castle. */
  private startBuildings(team: number): void {
    const S = this.setupOf(team);
    const home = this.tiles[baseTile(team)];
    const foe = this.flow[enemyOf(team)]!;
    const spot = (): number => {
      let best = -1;
      for (const n of home.nb) {
        const t = this.tiles[n];
        if (t.obst || t.bld) continue;
        if (best < 0 || foe[n] < foe[best]) best = n;
      }
      return best;
    };
    if (S.barracks >= 0) {
      const ti = spot();
      if (ti >= 0) this.addBuilding(team, 'barracks', ti, { unit: this.pickUnit(S.barracks), rarity: S.barracks });
    }
    for (let k = 0; k < S.towers; k++) {
      const ti = spot();
      if (ti >= 0) this.addBuilding(team, 'tower', ti, null);
    }
  }

  pickUnit(rarity: number): UnitKey {
    const list = UNITS_BY_RARITY[rarity];
    return list[this.rng.loot.int(list.length)];
  }
  spawnUnit(team: number, type: UnitKey, x: number, y: number, barId: number): Unit {
    return this.combat.spawnUnit(team, type, x, y, barId);
  }

  // ---------- commands ----------
  /** One player command: flip (offer tile to build, or -1) or ff (forfeit). Flipping a card is
   *  the player's only move. Everything is validated here: a malformed or hostile command
   *  (another team's tile, no offer there, not enough gold, wrong phase) just does nothing. */
  applyCommand(c: Cmd): void {
    const team = c.owner;
    if (team !== TEAM_BLUE && team !== TEAM_RED) return;
    if (c.ff) {
      if (this.phase !== PHASE_END) this.endMatch(enemyOf(team), 'forfeit');
      return;
    }
    const f = c.flip | 0;
    if (this.phase === PHASE_PLAY && f >= 0 && f < NTILES && this.team[team].offers[f] >= 0) this.economy.tryBuy(team, f);
  }

  // ---------- main step ----------
  /** Advance one tick. cmds: this tick's commands (any order; applied by owner). */
  step(cmds: readonly Cmd[] | null): void {
    this.events.length = 0;
    for (const t of TEAMS) {
      const g = this.guards[t];
      g.px = g.x;
      g.py = g.y;
    }
    for (const u of this.units) { u.px = u.x; u.py = u.y; }
    for (const p of this.projs) { p.px = p.x; p.py = p.y; }
    if (cmds && cmds.length) {
      for (const owner of TEAMS) for (const c of cmds) if (c.owner === owner) this.applyCommand(c);
    }

    this.holdTeam = TEAM_NONE;
    if (this.phase === PHASE_INTRO) {
      this.introT--;
      const c = Math.ceil(this.introT / TICK_RATE);
      if (c < this.lastCount && c >= 1 && c <= 3) {
        this.lastCount = c;
        this.emit('count', { n: c });
      }
      if (this.introT <= 0) {
        this.phase = PHASE_PLAY;
        this.emit('fight');
      }
    } else if (this.phase === PHASE_PLAY) {
      // the opening hold: the clock waits, and so does red (its AI, its income, its barracks)
      this.holdTeam = this.holding() ? TEAM_RED : TEAM_NONE;
      if (this.holdTeam) this.held++;
      else {
        if (this.config.hold) this.holdOver = true;
        this.playT++;
        if (this.playT >= this.siegeAt && (this.playT - this.siegeAt) % SIEGE.every === 0) this.emit('siege', { n: this.siegeLevel() });
      }
      this.economy.update();
      if (this.config.aiRed && this.holdTeam !== TEAM_RED) this.aiPlayer.update(TEAM_RED);
      if (this.config.aiBlue) this.aiPlayer.update(TEAM_BLUE);
      this.castleGuard.update();
      this.combat.updateBuildings();
      this.troops.update();
      this.projectiles.update();
      this.countTiles();
      this.economy.updateQuests();
      // time is up: the side holding more tiles wins, an even split is a draw
      if (this.phase === PHASE_PLAY && this.playT >= this.limitAt) {
        const a = this.team[TEAM_BLUE].tiles, b = this.team[TEAM_RED].tiles;
        this.endMatch(a > b ? TEAM_BLUE : b > a ? TEAM_RED : TEAM_NONE, 'time');
      }
    }
    this.tick++;
  }

  endMatch(winner: number, reason: EndReason): void {
    if (this.phase === PHASE_END) return;
    this.phase = PHASE_END;
    if (reason === 'base') {
      // the winner sweeps the map
      for (const t of this.tiles) {
        const b = this.ent(t.bld);
        if (!t.obst && !(b && b.team === winner)) t.owner = winner;
      }
      for (const u of this.units) if (u.team !== winner) u.alive = 0;
      this.units = this.units.filter((u) => u.alive);
      // and the cards follow the ground, as they do all match (offerable): the loser's board is
      // the winner's colour now, and the victory screen is the last thing a player looks at --
      // a card left standing on it there is the one place the rule would be seen to break.
      for (const t of TEAMS) this.claims.recomputeOffers(t);
    }
    this.countTiles();
    this.result = { winner, reason, blue: this.team[TEAM_BLUE].tiles, red: this.team[TEAM_RED].tiles, tick: this.tick };
    this.emit('end', { winner, reason, blue: this.result.blue, red: this.result.red });
  }

  // ---------- replays (replay.ts) ----------
  /** Call after each step to record the checkpoint hashes a replay stores. */
  recordChecks(): void {
    if (this.tick > 0 && this.tick % REPLAY_CHECK_EVERY === 0) this.checks.push([this.tick, this.hash()]);
  }

  /** The match so far as a replay, given the command log that drove it. */
  makeReplay(log: readonly PackedCmd[]): Replay {
    return {
      v: ENGINE_VERSION, config: makeConfig(this.config),
      log: log.slice(), endTick: this.tick, hash: this.hash(), checks: this.checks.slice(), result: this.result,
    };
  }

  /** Every tick; indexed loops, `for...of` made an iterator result per pass (D189). */
  countTiles(): void {
    let a = 0, b = 0;
    const ts = this.tiles;
    for (let i = 0; i < ts.length; i++) {
      if (ts[i]!.owner === TEAM_BLUE) a++;
      else if (ts[i]!.owner === TEAM_RED) b++;
    }
    this.team[TEAM_BLUE].tiles = a;
    this.team[TEAM_RED].tiles = b;
    let ua = 0, ub = 0;
    for (let i = 0, us = this.units; i < us.length; i++) {
      const u = us[i]!;
      if (!u.alive) continue;
      if (u.team === TEAM_BLUE) ua++;
      else ub++;
    }
    this.team[TEAM_BLUE].units = ua;
    this.team[TEAM_RED].units = ub;
  }
}

