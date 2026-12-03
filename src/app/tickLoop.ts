// The sim's pace and its fixed-step advance, out of game.ts. One pace for both clocks: the sim
// steps at TICK_RATE times it, and the view's dt is the wall dt times it (game.ts frame), so a 4×
// replay, the dev speed and an online catch-up move the effects as fast as the fight they show.

import { catchUpRate } from '../net/netInput';
import { TICK_RATE } from '../sim/fixed';
import type { Fx } from './events';
import type { Game } from './game';
import { JUMP_BACKLOG } from './online';

/** How many times real time the sim runs this frame: the replay's speed (0 while it is paused),
 *  the dev speed and the online catch-up. */
export function simPace(g: Game): number {
  return (g.mode === 'watch' ? g.watchSpeed : 1) * g.dev.speed * catchUpRate(g.backlog());
}

/** Advance the sim by real time dt (seconds). Returns the interpolation alpha. */
export function advance(g: Game, dt: number): number {
  const fx: Fx = g.mode === 'demo' ? 'visual' : 'full';
  if (g.mode === 'online') {
    g.online.sendInput();
    const back = g.backlog();
    if (back > JUMP_BACKLOG) {
      const until = g.eng.tick + back - 6;
      while (g.eng.tick < until) {
        const c = g.source.take(g.eng.tick);
        if (!c) break;
        g.simStep(c, 'none');
      }
      g.loop.reset();
      g.renderer.reset();
    }
  }
  return g.loop.run(dt * TICK_RATE * simPace(g), () => {
    g.input?.push(g.collector.drain());
    const cmds = g.source.take(g.eng.tick);
    // a stall: the relay has not confirmed this frame yet
    if (!cmds) return false;
    g.simStep(cmds, fx);
    return true;
  });
}
