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
// Projectiles (projectiles.ts), AiPlayer (ai.ts), Muster (muster.ts: who a barracks trains),
// Remnants (remnants.ts: the castle, and what a side has left once it falls), Paths (path.ts:
// the BFS) and UnitDebug (unitDebug.ts, read-only). Two more keep what is not a rule of the match:
// EntityFactory (entities.ts: every guard, building and troop is made there) and EngineCodec
// (engineCodec.ts: the state as plain data, its hash, snapshot and restore). They hold only the
// engine and scratch buffers (Remnants a cache made from the buildings): every bit of state that is
// hashed or snapshotted lives here, in the fields below.

import { AiPlayer } from './ai';
import { Claims } from './claims';
import { CardLayout } from './cardLayout';
import { Combat } from './combat';
import { Economy } from './economy';
import { Fortune } from './fortune';
import { ticks, TICK_RATE } from './fixed';
import { NTILES, worldToTile } from './hex';
import { EngineCodec, type EngineState, type RngKey } from './engineCodec';
import { EntityFactory } from './entities';
import { distanceField, Paths } from './path';
import type { Cmd, PackedCmd } from './input';
import { baseTile, generateMap, type ThemeKey, type Tile } from './map';
import { Prng, streamSeed } from './prng';
import { makeConfig, type ConfigInput, type SideConfig } from './setup';
import { SidePower } from './sidePower';
import { Traits } from './traitWork';
import { Muster } from './muster';
import {
  BLD_RADIUS, ENGINE_VERSION, enemyOf, GUARD, INTRO_TICKS, SIEGE, siegeLevel,
  PHASE_END, PHASE_INTRO, PHASE_PLAY, TEAM_BLUE, TEAM_NONE, TEAM_RED, TEAMS, UNITS,
  type BuildingType, type UnitKey,
} from './rules';
import { Projectiles } from './projectiles';
import { Remnants } from './remnants';
import { REPLAY_CHECK_EVERY, type Replay } from './replay';
import { Troops } from './troops';
import { UnitDebug, type CrowdProbe } from './unitDebug';
import { CastleGuard, guardSpots, type GuardSpots } from './guard';
import {
  isDown, type AiState, type Building, type EndReason, type EngineConfig, type Entity, type Guard, type MatchResult,
  type Projectile, type SimEvent, type SimEventType, type TeamState, type Unit,
} from './types';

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
  readonly codec = new EngineCodec(this);
  readonly entities = new EntityFactory(this);
  readonly claims = new Claims(this);
  readonly economy = new Economy(this);
  readonly fortune = new Fortune(this);
  readonly power = new SidePower(this);
  readonly traits = new Traits(this);
  readonly combat = new Combat(this);
  readonly castleGuard = new CastleGuard(this);
  readonly troops = new Troops(this);
  readonly projectiles = new Projectiles(this);
  readonly aiPlayer = new AiPlayer(this);
  readonly muster = new Muster(this);
  readonly remnants = new Remnants(this);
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
    this.guards = [null as unknown as Guard, this.entities.guard(TEAM_BLUE), this.entities.guard(TEAM_RED)];
    for (const t of TEAMS) this.muster.startBuildings(t);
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
  /** Every mutable field, as plain data (engineCodec.ts). */
  stateOf(): EngineState {
    return this.codec.state();
  }

  /** The state's hash, as an engine of version `v` takes it: the version is part of the state, so
   *  a replay from an older engine that this one still plays (rules.ts playable) is compared with
   *  hash(rep.v). Everything of this version leaves it out. */
  hash(v = ENGINE_VERSION): number {
    return this.codec.hash(v);
  }

  /** A deep, JSON-safe copy of the state: survives postMessage, storage and the wire. */
  snapshot(): EngineState {
    return this.codec.snapshot();
  }

  static restore(snap: EngineState): Engine {
    const s = EngineCodec.open(snap);
    const e = new Engine(s.config);
    e.codec.load(s);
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
  setupOf(team: number): SideConfig {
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

  /** A new building of `team` on the tile, which it claims with the ground around (entities.ts). */
  addBuilding(team: number, type: BuildingType, ti: number, barracks: { unit: UnitKey; rarity: number } | null): Building {
    return this.entities.building(team, type, ti, barracks);
  }

  /** A new troop of `team` at (x, y), out of the barracks `barId` (0: none). */
  spawnUnit(team: number, type: UnitKey, x: number, y: number, barId: number): Unit {
    return this.entities.unit(team, type, x, y, barId);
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
        this.muster.banners();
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
    if (reason === 'razed') {
      // the loser has not a building left (D343): the winner sweeps the map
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

