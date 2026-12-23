// What the arena's rule tests are played on: a save, a hub and a way to play a match. Tests only.

import { loadSave } from '../../save';
import { grownSave, metaRig } from '../../../test/metaRig';
import type { MatchDone } from '../core/metaBus';

export const done = (won: boolean): MatchDone => ({ kind: { kind: 'arena' }, mode: 'arena', won, secs: 90, goals: 0, flips: 3, units: {}, builds: {}, events: {} });

export function rig(level = 2, save = grownSave()) {
  const r = metaRig({ level, save });
  const arena = r.hub.registry.get('arena');
  r.hub.start();
  const play = (won: boolean): void => {
    arena.begin(arena.rival());
    r.hub.bus.emit('match', done(won));
  };
  return { r, save, arena, a: () => r.save.meta.arena, play };
}

/** As the browser's storage hands it back. */
export const stored = (save: unknown) => {
  const raw = JSON.stringify(save);
  return loadSave({ getItem: () => raw, setItem: () => undefined, removeItem: () => undefined } as unknown as Storage);
};
