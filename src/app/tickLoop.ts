// The sim's pace, one number for both clocks: matchLoop.ts steps the sim at TICK_RATE times it and hands
// it to the renderer, whose effects run at it (renderer.ts draw), so a 4× replay, the dev speed and
// an online catch-up move the effects as fast as the fight they show.

import { catchUpRate } from '../net/netInput';

/** How many times real time the sim runs this frame: the replay's speed (0 while it is paused),
 *  the dev speed and the online catch-up (1 with no backlog). */
export function simPace(mode: string, watchSpeed: number, devSpeed: number, backlog: number): number {
  return (mode === 'watch' ? watchSpeed : 1) * devSpeed * catchUpRate(backlog);
}
