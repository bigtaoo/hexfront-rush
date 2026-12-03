// The screens opened over the menu's demo match: the menu itself, how to play, the campaign's
// chapter map, a leaderboard and a stage's brief. Each writes its words first and shows its panel
// after, so the fits dom.ts show() runs (the wooden buttons' words, the menu's tools row and
// corners) measure the words the player will read: shown first, the menu's main button was
// measured with the last screen's title in it and a long German or Polish one crossed its rim.
// Words that change while a panel is up (a leaderboard's rows coming in) are fitted again then.

import type { Board } from '../platform/types';
import { showBoard, showBrief, showChapter, updateMenu, type MatchKind } from './campaignUi';
import { $, openPanel, refit, updateRecord } from './dom';
import type { Game } from './game';
import { levelTag } from './telemetry';

/** The menu's panel, its record and buttons brought up to date. toMenu's last step, and the
 *  whole way back from a screen opened over the menu's own demo (the menu's leaderboard). */
export function menuPanel(g: Game): void {
  g.state = 'menu';
  updateRecord(g.save);
  updateMenu(g.save, g.online.available(), g.platform.leaderboardReady());
  g.show('menu');
}

export function openHowTo(g: Game): void {
  g.state = 'howto';
  g.show('howto');
}

export function openCampaign(g: Game, ch: number): void {
  g.state = 'campaign';
  g.chapter = ch;
  showChapter(g.save, ch, g.hardMode, (id) => openBrief(g, g.hardMode ? { kind: 'stage', id, hard: true } : { kind: 'stage', id }));
  $('boardBtn').classList.toggle('hidden', !g.platform.leaderboardReady());
  g.show('campaign');
}

/** A leaderboard (the campaign's stars, the daily challenges won), read when opened. */
export function openBoard(g: Game, board: Board): void {
  g.state = 'campaign';
  g.board = board;
  showBoard(null, board, g.boardFromMenu);
  g.show('board');
  void g.platform.topScores(board).then((rows) => {
    if (openPanel() !== 'board' || g.board !== board) return;
    showBoard(rows, board, g.boardFromMenu);
    refit('board');
  });
}

/** The brief before a stage or the daily challenge; its button starts the match. */
export function openBrief(g: Game, m: Exclude<MatchKind, { kind: 'quick' }>): void {
  g.sound.play('tap');
  g.state = 'brief';
  g.match = m;
  showBrief(g.save, m);
  g.tele.briefOpen(levelTag(m));
  g.ads.showBrief(true);
  g.show('brief');
}
