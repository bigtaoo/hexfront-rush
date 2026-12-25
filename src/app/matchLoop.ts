// The fixed-step loop (taken out of game.ts): the sim advances in fixed 30 Hz ticks from an
// accumulator (stepLoop.ts); each tick takes that tick's commands from an input source (LocalInput
// offline, NetInput online) and stops when the source has none yet. The renderer draws between the
// last two ticks (alpha). Player input never touches the sim directly: it goes through an
// InputCollector into commands.

import type { Ticker } from 'pixi.js';
import { T } from '../shared/i18n';
import { TICK_RATE } from '../sim/fixed';
import type { Cmd } from '../sim/input';
import type { Status } from '../view/hud';
import { goalTrack } from './campaignUi';
import type { Fx } from './events';
import type { Game } from './game';
import { JUMP_BACKLOG } from './online';
import { StepLoop } from './stepLoop';
import { simPace } from './tickLoop';

/** Online state checkpoint interval, ticks. */
const HASH_EVERY = TICK_RATE;

export class MatchLoop {
  private readonly steps = new StepLoop();
  /** The status line while a replay plays, and the clock the renderer is drawn on: one each, kept,
   *  so a frame makes no new objects for them. */
  private readonly watchLine: Status = { text: '' };
  private readonly clock = { pace: 1, paused: false };

  constructor(private readonly g: Game) {}

  /** A new engine: no time banked. */
  reset(): void {
    this.steps.reset();
  }

  /** The next frame draws the tick the sim stands on, not partway to the next (a paused replay). */
  standOnTick(): void {
    this.steps.acc = 0.999;
  }

  /** Confirmed frames waiting to be stepped (always 0 offline). */
  backlog(): number {
    return this.g.source.backlog(this.g.eng.tick);
  }

  /** One sim tick with its bookkeeping (watchCtl.ts runs it too, to seek a replay). */
  simStep(cmds: Cmd[], fx: Fx): void {
    const g = this.g, eng = g.eng;
    eng.step(cmds);
    eng.recordChecks();
    g.stats.step(eng, g.localTeam);
    g.meta.step(eng);
    g.hub.tally.step(g);
    g.matchEvents.handle(eng, fx);
    g.onTick?.(eng);
    if (g.mode === 'online' && eng.tick % HASH_EVERY === 0) g.online.sendHash(eng);
  }

  /** Before the frame's ticks: online, sends the player's input and, when the relay has run far
   *  ahead (a tab back from the background), jumps to near its front without drawing. Returns the
   *  confirmed frames still waiting: the frame's one reading of the backlog. */
  private catchUp(): number {
    const g = this.g;
    if (g.mode !== 'online') return this.backlog();
    g.online.sendInput();
    const back = this.backlog();
    if (back <= JUMP_BACKLOG) return back;
    const until = g.eng.tick + back - 6;
    while (g.eng.tick < until) {
      const c = g.source.take(g.eng.tick);
      if (!c) break;
      this.simStep(c, 'none');
    }
    this.steps.reset();
    g.renderer.reset();
    return this.backlog();
  }

  /** Advance the sim by real time dt (seconds) at `pace` (tickLoop.ts simPace). Returns the
   *  interpolation alpha. */
  private advance(dt: number, pace: number): number {
    const g = this.g;
    const fx: Fx = g.mode === 'demo' ? 'visual' : 'full';
    return this.steps.run(dt * TICK_RATE * pace, () => {
      g.input?.push(g.collector.drain());
      const cmds = g.source.take(g.eng.tick);
      // a stall: the relay has not confirmed this frame yet
      if (!cmds) return false;
      this.simStep(cmds, fx);
      return true;
    });
  }

  /** One display frame (app.ticker, by way of Game.frame). */
  frame(ticker: Pick<Ticker, 'deltaMS'>): void {
    const g = this.g;
    const ms = Math.max(0, ticker.deltaMS);
    const dt = Math.min(0.05, ms / 1000);
    const realDt = Math.min(1, ms / 1000);
    // the new home's board, once drawn, stands still: only the sound goes on
    if (g.meta.home.asleep) return g.sound.update(realDt);
    const online = g.mode === 'online';
    const match = g.state === 'match';
    const active = match || g.state === 'result' || g.mode === 'demo';
    // online the sim cannot pause: the rival keeps playing, so it always follows the relay
    const run = active && (online || !g.paused) && !g.meta.home.still;
    let alpha = 1;
    let pace = 1;
    if (run) {
      g.timers.demo(dt);
      pace = simPace(g.mode, g.watchMode.speed, g.dev.speed, this.catchUp());
      alpha = this.advance(online ? realDt : dt, pace);
      g.tut?.update(dt, pace);
      g.hints.update(g, dt);
      g.timers.update(dt, pace);
      g.watchMode.update();
    }
    g.ui.demo = g.mode === 'demo';
    g.ui.look = g.canLook();
    g.ui.covered = g.paused || !match;
    if (online && match) g.renderer.status = g.online.statusLine();
    else if (g.mode === 'watch' && match) {
      this.watchLine.text = T('watching');
      g.renderer.status = this.watchLine;
    } else if (g.mode === 'solo' && match) g.renderer.status = g.tut ? null : goalTrack(g.match, g.stats.taken(g.localTeam));
    g.controls.keyPan(realDt);
    this.clock.pace = pace;
    this.clock.paused = g.paused && match;
    g.renderer.draw(g.eng, alpha, g.paused && !online ? 0 : dt, g.ui, this.clock);
    g.sound.update(dt);
  }
}
