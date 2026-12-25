// A save read in place of the one the session goes on with (taken out of game.ts): the host's,
// answered after the session had started on an empty one (the platform's storage:
// playgama/bridgeStore.ts), or the one another tab of the player went on with (otherTab.ts).

import { BoardScores } from './boardScores';
import { updateMuteIcon } from './dom';
import type { Game } from './game';
import { loadSave } from './save';

export class LateSave {
  /** The host's save has come and waits for the way back to the menu. */
  private waiting = false;

  constructor(private readonly g: Game) {}

  /** The host's save is in. Nothing this session does can be kept while it waits, so it takes the
   *  session's place on the way back to the menu: at once, unless a match, its result or the online
   *  lobby is on, which keep it until they end. */
  came(): void {
    const g = this.g;
    this.waiting = true;
    // the tutorial the first run went into by itself (firstRun) was asked for by the empty save: a
    // save the host kept is a player who has been here, and goes to their menu now
    const auto = g.state === 'match' && g.mode === 'solo' && g.tut !== null;
    if (auto || (g.state !== 'match' && g.state !== 'result' && g.state !== 'online' && g.state !== 'boot')) g.toMenu();
  }

  /** On the way back to the menu (Game.toMenu): the save that waited takes its place. */
  settle(): void {
    if (!this.waiting) return;
    this.waiting = false;
    if (this.g.platform.adoptLateSave?.()) this.read();
  }

  /** The stored save read in place of the session's: the same object, so every holder of g.save sees it. */
  read(): void {
    const g = this.g;
    Object.assign(g.save, loadSave(g.platform.storage));
    g.hub.reopen();
    // the labels' flag was read from the save the session began on
    g.introFlag.wire();
    updateMuteIcon(g.save);
    const scores = new BoardScores(g.save);
    g.platform.submitScore('stars', scores.stars);
    if (scores.daily) g.platform.submitScore('daily', scores.daily);
  }
}
