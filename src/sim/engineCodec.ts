// The engine's state as plain data (taken out of engine.ts): what is hashed, snapshotted and
// restored. A field added to the engine's state is added here in three places: EngineState, state()
// and load().

import type { Engine } from './engine';
import { hashState } from './hash';
import { NTILES } from './hex';
import { Prng } from './prng';
import { ENGINE_VERSION, TEAMS } from './rules';
import type { AiState, Building, EngineConfig, Guard, MatchResult, Projectile, TeamState, Unit } from './types';

const RNG_KEYS = ['offer', 'loot', 'unit', 'ai1', 'ai2', 'quest', 'guard1', 'guard2'] as const;
export type RngKey = (typeof RNG_KEYS)[number];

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

/** Reads the engine's state out and in (Engine.codec). It keeps no state of its own. */
export class EngineCodec {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  /** Every mutable field, as plain data. Static map data is rebuilt from the seed instead. */
  state(): EngineState {
    const e = this.e;
    const owner: number[] = new Array(NTILES), bld: number[] = new Array(NTILES);
    const rubble: number[] = new Array(NTILES), event: number[] = new Array(NTILES);
    for (let i = 0; i < NTILES; i++) {
      const t = e.tiles[i];
      owner[i] = t.owner;
      bld[i] = t.bld;
      rubble[i] = t.rubble;
      event[i] = t.event;
    }
    const r = e.rng;
    return {
      v: ENGINE_VERSION, config: e.config, tick: e.tick, phase: e.phase, introT: e.introT,
      playT: e.playT, ...(e.config.hold ? { held: e.held, holdOver: e.holdOver } : {}), lastCount: e.lastCount,
      nextId: e.nextId, result: e.result,
      tiles: { owner, bld, rubble, event },
      guards: [e.guards[1], e.guards[2]], units: e.units, blds: e.blds, projs: e.projs,
      team: [e.team[1], e.team[2]], ai: [e.ai[1], e.ai[2]], quests: e.questList,
      rng: {
        offer: r.offer.peek(), loot: r.loot.peek(), unit: r.unit.peek(),
        ai1: r.ai1.peek(), ai2: r.ai2.peek(), quest: r.quest.peek(), guard1: r.guard1.peek(), guard2: r.guard2.peek(),
      },
    };
  }

  /** The state's hash, as an engine of version `v` takes it (Engine.hash). */
  hash(v: number): number {
    return hashState({ ...this.state(), v });
  }

  /** A deep, JSON-safe copy of the state. */
  snapshot(): EngineState {
    return JSON.parse(JSON.stringify(this.state())) as EngineState;
  }

  /** A copy of `snap` for a new engine to load; throws when another version took it. */
  static open(snap: EngineState): EngineState {
    if (snap.v !== ENGINE_VERSION) throw new Error(`snapshot from engine v${snap.v}, this is v${ENGINE_VERSION}`);
    return JSON.parse(JSON.stringify(snap)) as EngineState;
  }

  /** Puts the state `s` (open) into this engine, freshly made from s.config. */
  load(s: EngineState): void {
    const e = this.e;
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
  }
}
