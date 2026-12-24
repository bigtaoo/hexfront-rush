// The screens opened over the menu's demo match: the menu itself, how to play, the campaign's
// chapter map, a leaderboard and a stage's brief. Each writes its words first and shows its panel
// after, so the fits dom.ts show() runs (the wooden buttons' words, the menu's tools row and
// corners) measure the words the player will read: shown first, the menu's main button was
// measured with the last screen's title in it and a long German or Polish one crossed its rim.
// Words that change while a panel is up (a leaderboard's rows coming in) are fitted again then.

import type { Board } from '../platform/types';
import { showBoard, updateMenu, type BriefKind } from './campaignUi';
import { $, openPanel, refit, updateRecord } from './dom';
import type { Game } from './game';
import type { EliteScreens } from './meta/elite/EliteScreens';
import { levelTag } from './telemetry';

/** The screens over the menu, kept by the game (`game.screens`). */
export class Screens {
  constructor(private readonly g: Game) {}

  /** The menu's panel, its record and buttons brought up to date. toMenu's last step, and the
   *  whole way back from a screen opened over the menu's own demo (the menu's leaderboard). */
  menu(): void {
    const g = this.g;
    g.state = 'menu';
    updateRecord(g.save);
    updateMenu(g.save, g.online.available(), g.platform.leaderboardReady());
    g.show('menu');
  }

  howTo(): void {
    this.g.state = 'howto';
    this.g.show('howto');
  }

  /** The map and the brief, with what the elite stages add to them and to the results; the way on
   *  from a match too strong is the troops' page. */
  get elite(): EliteScreens {
    const { screens } = this.g.hub.registry.get('elite');
    screens.onGrow ??= () => void this.g.meta.home.open('units');
    return screens;
  }

  campaign(ch: number): void {
    const g = this.g;
    g.state = 'campaign';
    g.chapter = ch;
    const { elite } = this;
    elite.chapter(ch, g.hardMode, (id) => this.brief(elite.shown ? { kind: 'elite', id } : g.hardMode ? { kind: 'stage', id, hard: true } : { kind: 'stage', id }), g.hub.registry.get('commander').shownPower());
    $('boardBtn').classList.toggle('hidden', !g.platform.leaderboardReady());
    g.show('campaign');
  }

  /** A leaderboard (the campaign's stars, the daily challenges won), read when opened. */
  board(board: Board): void {
    const g = this.g;
    g.state = 'campaign';
    g.board = board;
    showBoard(null, board, g.boardFromMenu);
    g.show('board');
    // one that could not be read is shown as one without rows, never as one still coming (D656)
    void g.platform.topScores(board).catch(() => []).then((rows) => {
      if (openPanel() !== 'board' || g.board !== board) return;
      showBoard(rows, board, g.boardFromMenu);
      refit('board');
    });
  }

  /** The brief before a stage or the daily challenge; its button starts the match. */
  brief(m: BriefKind): void {
    const g = this.g;
    g.sound.play('tap');
    g.state = 'brief';
    g.match = m;
    this.elite.brief(m, g.hub.registry.get('commander').shownPower());
    g.tele.briefOpen(levelTag(m));
    g.ads.showBrief(true);
    g.show('brief');
  }
}
