// Watching a replay: the replay on screen and how fast it plays, starting one from its first tick,
// and holding a replay cut short at its last tick with the results saying it is over. The results'
// "watch replay" and Hexfront.watch on the console come here through Game.watch (artGate.ts wraps
// that one). On a local host watchCtl.ts adds pause, step, seek and the debug overlay on top; it
// exists only there, so this part, which every player's "watch replay" needs, cannot live in it.

import { ReplayInput, type Replay } from '../sim/replay';
import { ENGINE_VERSION, playable, TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { $ } from './dom';
import type { Game } from './game';

/** The replay speeds the speed button steps through. */
export const WATCH_SPEEDS = [1, 2, 4, 8] as const;

export class WatchMode {
  /** The replay being watched, or null. */
  rep: Replay | null = null;
  /** Its speed, ticks per tick of real time; 0: held (watchCtl.ts's pause). */
  speed: number = WATCH_SPEEDS[0];

  constructor(private readonly g: Game) {}

  /** Shows `rep` from its start; false when this engine does not play its version (rules.ts playable).
   *  The player's side is the one the AI did not play (blue when both or neither did). */
  start(rep: Replay): boolean {
    if (!playable(rep.v)) {
      console.warn(`[hexfront] that replay is from engine v${rep.v}, this is v${ENGINE_VERSION}`);
      return false;
    }
    const g = this.g;
    g.tele.quit('replay');
    g.uploads?.end();
    g.recorder.end();
    g.platform.gameplayStop();
    g.online.stop();
    g.mode = 'watch';
    this.rep = rep;
    g.state = 'match';
    g.show(null);
    g.tut = null;
    const { aiBlue, aiRed } = rep.config;
    g.setupEngine(rep.config, aiBlue && !aiRed ? TEAM_RED : TEAM_BLUE, new ReplayInput(rep));
    this.setSpeed(WATCH_SPEEDS[0]);
    g.sound.music('battle');
    return true;
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    $('speedBtn').textContent = speed ? `${speed}×` : '❚❚';
  }

  /** What the results' "watch replay" shows: the replay being watched, else the last match. */
  toWatch(): Replay | null {
    return this.g.mode === 'watch' ? this.rep : this.g.lastReplay;
  }

  /** After the frame's ticks: a replay cut short holds its last tick, and the results say it is over. */
  update(): void {
    const g = this.g;
    const w = this.rep;
    if (w && g.mode === 'watch' && g.state === 'match' && !g.eng.result && g.eng.tick >= w.endTick) g.showResult(null);
  }
}
