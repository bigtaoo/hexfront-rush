// Engine v42's own matches, kept so that v43 can be held against them: nine matches, each with the
// replay v42 made and its state's path tick by tick (trajectory.ts), written by v42 itself before
// anything in the engine changed. A side's loadout came in with v43; at its standard values a match
// must still walk v42's path, hashed as v42 hashed it (the state names its version, so the raw
// hashes differ by that one field). Split over test files so they run side by side.

import { Engine } from '../sim/engine';
import { hashState } from '../sim/hash';
import type { Replay } from '../sim/replay';
import { ReplayInput } from '../sim/replay';
import kept from './fixtures/v42.json';
import { Trajectory } from './trajectory';

export interface KeptMatch {
  path: string;
  replay: Replay;
}

export const V42 = kept as unknown as Record<string, KeptMatch>;

/** Plays a kept match again on this engine: the first tick that leaves v42's path (0: none does),
 *  and the state's hash at the end, as v42 would have hashed it. `config` stands in for the kept
 *  one, to write the same match another way. */
export function walk(m: KeptMatch, config = m.replay.config): { parts: number; ticks: number; end: number } {
  const e = new Engine(config), input = new ReplayInput(m.replay), path = new Trajectory();
  let end = 0;
  while (e.tick < m.replay.endTick) {
    e.step(input.take(e.tick));
    path.add((end = hashState({ ...e.stateOf(), v: 42 })));
  }
  return { parts: path.partsFrom(m.path), ticks: path.ticks, end };
}
