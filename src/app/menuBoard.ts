// The lobby's leaderboard button. The leaderboard used to be reachable only from the campaign's
// chapter map, a screen a player who has finished the tutorial has to choose to open; the
// lobby's corner tokens (how to play, achievements, settings) are on screen every time. It shows
// with the other extras once the tutorial is done, and only on a platform that has a leaderboard
// (campaignUi.ts menuHidden).

import { updateMenu } from './campaignUi';
import { $ } from './dom';
import type { Game } from './game';

/** The button, and the board's back button going back where the board was opened from: this
 *  listener is added before boot's (which goes to the campaign) and takes the click when the board
 *  was opened from the menu. */
export function wireMenuBoard(g: Game): void {
  $('menuBoardBtn').addEventListener('click', () => {
    g.sound.unlock();
    g.sound.play('tap');
    // set first: the board draws its empty state's buttons by where it was opened from
    g.boardFromMenu = true;
    g.openBoard();
  });
  $('boardBack').addEventListener('click', (e) => {
    // opened from the chapter map: boot's own listener takes the click back there
    if (!g.boardFromMenu) return;
    // opened from the menu: back to it, and boot's listener never hears this click
    e.stopImmediatePropagation();
    g.boardFromMenu = false;
    g.sound.play('tap');
    g.state = 'menu';
    g.show('menu');
    updateMenu(g.save, g.online.available());
  });
}
