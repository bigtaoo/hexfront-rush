// Replays: (config, packed command log) reproduces a match bit for bit. A replay also stores the
// final hash and checkpoint hashes, so a mismatch says *when* two runs diverged.
//
// Where they come from: the game keeps the last match (Game.lastReplay); a solo match goes to the
// collector's POST /r (app/replayUpload.ts); the relay records each online match itself, with the
// hashes both seats agreed on as checkpoints (server/collector.ts onlineDoc). `npm run replays` plays
// the collected ones again (replayStats.ts), and the game can show one (Game.watch, ReplayInput).
// The engine writes them (Engine.makeReplay, Engine.recordChecks); ReplayRun (replayRun.ts) plays
// one back.

import type { Engine } from './engine';
import { unpackCmd, type Cmd, type InputSource, type PackedCmd } from './input';
import type { EngineConfig, MatchResult } from './types';

/** Ticks between stored checkpoint hashes (Engine.recordChecks). */
export const REPLAY_CHECK_EVERY = 300;

export interface Replay {
  /** ENGINE_VERSION of the engine that played it: only the versions rules.ts playable() names play the same. */
  v: number;
  config: EngineConfig;
  log: PackedCmd[];
  endTick: number;
  hash: number;
  checks: [number, number][];
  result: MatchResult | null;
}

/** Group a packed log by tick: tick -> [cmd]. */
export function indexLog(log: readonly PackedCmd[]): Map<number, Cmd[]> {
  const by = new Map<number, Cmd[]>();
  for (const a of log) {
    const c = unpackCmd(a);
    if (!c) continue;
    let l = by.get(c.tick);
    if (!l) {
      l = [];
      by.set(c.tick, l);
    }
    l.push(c);
  }
  return by;
}

/** Looks inside a replay as it plays: the state just before each command and each step (the
 *  state after a step, with its events, is what onTick sees). */
export interface PlayHooks {
  beforeCommand?(e: Engine, c: Cmd): void;
  beforeStep?(e: Engine): void;
}

/** An input source that feeds a replay's commands back, for showing it: it stops (null) at the
 *  replay's end, so a replay cut short (the page was hidden) holds its last state. */
export class ReplayInput implements InputSource {
  private readonly by: Map<number, Cmd[]>;
  /** What was fed, as a LocalInput logs it. */
  readonly log: PackedCmd[] = [];
  readonly replay: Replay;
  constructor(replay: Replay) {
    this.replay = replay;
    this.by = indexLog(replay.log);
  }
  take(tick: number): Cmd[] | null {
    if (tick >= this.replay.endTick) return null;
    const cmds = this.by.get(tick) ?? [];
    for (const c of cmds) this.log.push([c.tick, c.owner, c.flip, 0, 0, c.ff]);
    return cmds;
  }
  backlog(): number {
    return 0;
  }
}
