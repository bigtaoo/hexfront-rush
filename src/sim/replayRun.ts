// Playing a replay back headless (replay.ts has the format): to its end or to a tick, against the
// hashes it stores.

import { Engine } from './engine';
import { indexLog, type PlayHooks, type Replay } from './replay';
import { ENGINE_VERSION, playable } from './rules';

/** Whether `rep` plays back to its own hashes on this engine (false for a version it does not play). */
export function checkReplay(rep: Replay): boolean {
  if (!playable(rep.v)) return false;
  try {
    return new ReplayRun(rep).ok;
  } catch {
    return false;
  }
}

/** Run a replay to `untilTick` (default: its end), all of it in the constructor. Throws on a
 *  replay from another engine version. */
export class ReplayRun {
  readonly engine: Engine;
  /** Every checkpoint matched and, played to its end, so did the final hash. */
  readonly ok: boolean;
  /** The first checkpoint tick whose hash differs, -1 when all match. */
  readonly firstBad: number;

  constructor(rep: Replay, untilTick?: number, onTick?: (e: Engine) => void, hooks: PlayHooks = {}) {
    if (!playable(rep.v)) throw new Error(`replay from engine v${rep.v}, this is v${ENGINE_VERSION}`);
    const e = new Engine(rep.config);
    const by = indexLog(rep.log);
    const end = untilTick === undefined ? rep.endTick : untilTick;
    const checks = new Map<number, number>();
    for (const ch of rep.checks || []) checks.set(ch[0], ch[1]);
    let firstBad = -1;
    while (e.tick < end) {
      const cmds = by.get(e.tick) || null;
      if (cmds && hooks.beforeCommand) for (const c of cmds) hooks.beforeCommand(e, c);
      hooks.beforeStep?.(e);
      e.step(cmds);
      if (onTick) onTick(e);
      if (checks.has(e.tick) && firstBad < 0 && checks.get(e.tick) !== e.hash(rep.v)) firstBad = e.tick;
    }
    this.engine = e;
    this.ok = firstBad < 0 && (end !== rep.endTick || e.hash(rep.v) === rep.hash);
    this.firstBad = firstBad;
  }
}
