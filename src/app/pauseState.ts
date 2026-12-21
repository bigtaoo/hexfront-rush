// The pause: the player's own (the pause menu, pauseMenu.ts, a solo match only), the page's (hidden),
// the host's and an ad's (ads.ts). Any of them stops a solo match; all but the player's own also
// silence the game (sysPaused: the player's own keeps the music and the buttons' taps). Online the
// sim never stops (the rival keeps playing): Game.frame runs it whatever this says.
// Game holds one (Game.pause); Game.paused reads it.

import { PHASE_END } from '../sim/rules';
import type { Game } from './game';

export class PauseState {
  /** Some pause is on (the flags below, as refresh last took them). */
  paused = false;
  /** The player's pause menu is open (a solo match). */
  userPause = false;
  private hidden = false;
  private hostPaused = false;
  /** When the host's or an ad's pause came on (ms, the clock's), for pause_stale. */
  private since = -1;

  constructor(
    private readonly g: Pick<Game, 'state' | 'mode' | 'eng' | 'platform' | 'controls' | 'sound' | 'ads' | 'tele' | 'show'>,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.refresh();
  }

  setHostPaused(paused: boolean): void {
    this.hostPaused = paused;
    this.refresh();
  }

  /** A press reached the board (controls.ts) on a visible page. A host's overlay or an ad would
   *  have taken it, so neither covers the game: a pause of theirs that is still on outlived what
   *  it was for -- its "resume" never came (D185: on Playgama a solo match stood frozen with no
   *  pause screen, every tap dropped) -- and it ends here; the press goes on to do what it does. */
  wake(): void {
    const host = this.hostPaused;
    const ad = this.g.ads.paused;
    if (this.hidden || !(host || ad)) return;
    this.hostPaused = false;
    if (ad) this.g.ads.offScreen();
    if (host) this.g.platform.dropHostPause();
    this.g.tele.stalePause(host ? 'host' : 'ad', Math.round((this.clock() - this.since) / 1000));
    this.refresh();
  }

  /** How long (ms) a host's or an ad's pause has held on a visible page; -1 with none on, or
   *  while the page is hidden (pauseHint.ts). */
  heldMs(): number {
    return this.hidden || this.since < 0 ? -1 : this.clock() - this.since;
  }

  /** The pause menu: only in a solo match being played. */
  canPause(): boolean {
    const g = this.g;
    return g.mode === 'solo' && g.state === 'match' && g.eng.phase !== PHASE_END;
  }

  setUserPause(on: boolean): void {
    if (on && !this.canPause()) return;
    this.userPause = on;
    this.refresh();
    this.g.show(on ? 'pause' : null);
  }

  /** Out of the pause menu without restarting the platform's gameplay (a new match or the menu
   *  does): Game.setupEngine. */
  drop(): void {
    if (!this.userPause) return;
    this.userPause = false;
    this.paused = this.sysPaused();
  }

  /** The pauses that silence the game: the player's own keeps the music and the buttons' taps. */
  sysPaused(): boolean {
    return this.hidden || this.hostPaused || this.g.ads.paused;
  }

  /** Takes the pause state as the flags now stand (ads.ts calls it when an ad comes and goes). */
  refresh(): void {
    const g = this.g;
    const p = this.sysPaused() || this.userPause;
    if (!(this.hostPaused || g.ads.paused)) this.since = -1;
    else if (this.since < 0) this.since = this.clock();
    g.sound.applyMute();
    if (p === this.paused) return;
    if (g.state === 'match' && g.mode !== 'watch' && g.eng.phase !== PHASE_END) {
      if (p) g.platform.gameplayStop();
      else g.platform.gameplayStart();
    }
    this.paused = p;
    if (p) g.controls.clear();
  }
}
