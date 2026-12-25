// Moving about in a replay being watched (watchCtl.ts): back and forth to any tick without playing
// the whole match from its start each time. Each tick the watch plays is noted; every KEY_EVERY
// ticks the engine's state is kept (Engine.snapshot), so a seek restores the nearest kept tick at
// or before where it is going and plays on from there, which goldens.test proves gives the very
// state a straight run does ("restoring snapshots change nothing").
//
// It also checks the replay as it is watched: each tick the replay holds a checkpoint hash for
// (sim/replay.ts recordChecks, every 300) is compared, and the first that differs is kept in
// `diverged`. A replay of this engine version that diverges means the engine is not deterministic
// or the record is broken; either way what is on screen is no longer what was played, and the
// replay bar says so instead of playing on quietly.

import { Engine } from '../sim/engine';
import type { EngineState } from '../sim/engineCodec';
import type { Replay } from '../sim/replay';
import { ENGINE_VERSION } from '../sim/rules';

/** Ticks between kept states: 20 s of play, about 75 for a 25-minute match. */
export const KEY_EVERY = 600;

interface Key {
  state: EngineState;
  /** How many of the engine's checkpoint hashes it had then. */
  checks: number;
}

export class ReplayCursor {
  private readonly keys = new Map<number, Key>();
  private readonly want = new Map<number, number>();
  /** The first tick whose hash is not the replay's, -1 while they all agree. */
  diverged = -1;

  constructor(
    readonly rep: Replay,
    private readonly every = KEY_EVERY,
  ) {
    for (const [t, h] of rep.checks ?? []) this.want.set(t, h);
  }

  /** The engine has just played a tick of this replay. */
  note(e: Engine): void {
    const t = e.tick;
    const want = this.want.get(t);
    if (want !== undefined && this.diverged < 0) {
      // the engine's own checkpoint hash is this version's: a replay from an older one it still
      // plays (rules.ts playable) needs the hash that version took
      const last = e.checks[e.checks.length - 1];
      const got = this.rep.v === ENGINE_VERSION && last && last[0] === t ? last[1] : e.hash(this.rep.v);
      if (got !== want) this.diverged = t;
    }
    if (t === this.rep.endTick && this.diverged < 0 && e.hash(this.rep.v) !== this.rep.hash) this.diverged = t;
    if (t % this.every === 0 && !this.keys.has(t)) this.keys.set(t, { state: e.snapshot(), checks: e.checks.length });
  }

  /** Ticks kept, ascending. */
  kept(): number[] {
    return [...this.keys.keys()].sort((a, b) => a - b);
  }

  /** The engine to play on from to reach `tick`: `cur` itself when it is at or before `tick` and
   *  no kept state lies nearer, else a fresh engine at the nearest kept tick at or before it (the
   *  match's start when none is). */
  from(cur: Engine, tick: number): Engine {
    let best = -1;
    for (const k of this.keys.keys()) if (k <= tick && k > best) best = k;
    if (cur.tick <= tick && cur.tick >= best) return cur;
    if (best < 0) return new Engine(this.rep.config);
    const key = this.keys.get(best)!;
    const e = Engine.restore(key.state);
    e.checks = cur.checks.slice(0, key.checks);
    return e;
  }
}
