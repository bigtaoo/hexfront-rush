// The lobby's leaderboard button. The leaderboard used to be reachable only from the campaign's
// chapter map, a screen a player who has finished the tutorial has to choose to open; the
// lobby's corner tokens (how to play, achievements, settings) are on screen every time. It shows
// with the other extras once the tutorial is done, and only on a platform that has a leaderboard
// (campaignUi.ts menuHidden).
//
// It also tells the lobby's backdrop camera where the lobby's own parts are, so a screen lying down
// frames the two castles clear of them (ui-fix B, backdropFrame.ts castleFrame).

import type { Rect } from '../view/backdropFrame';
import { $ } from './dom';
import type { Game } from './game';

/** What the lobby draws over its backdrop, which the backdrop's camera keeps the two castles clear
 *  of (ui-fix B, backdropFrame.ts castleFrame): the signboard, the buttons, the corner tokens. */
const MENU_PARTS = ['#menu > .menuSide', '#menu > .menuMain', '#menu > .menuTools', '#muteBtn', '#musicBtn'];
/** The first MENU_BODY of them, the signboard and the buttons: the lobby's body, which the whole
 *  board stands beside when it is all on one side (backdropFrame.ts castleFrame, D183); the corner tokens
 *  are on the board's side of the screen whatever the layout. */
const MENU_BODY = 2;
/** The air kept between a castle and a button (px). */
const AVOID_PAD = 8;
/** The air kept between the board's edge and the lobby's body beside it (px). */
const BESIDE_PAD = 16;

/** The boxes the camera keeps the castles out of: the parts on screen (a hidden one measures 0 x 0),
 *  each with a little air round it. */
export function avoidRects(boxes: readonly Rect[], pad = AVOID_PAD): Rect[] {
  return boxes
    .filter((b) => b.w > 0 && b.h > 0)
    .map((b) => ({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }));
}

/** The lobby's leaderboard button and its backdrop's view of the lobby, for one game. */
export class MenuBoard {
  private queued = false;
  constructor(private readonly g: Game) {}

  /** The button, and the board's back button going back where the board was opened from: this
   *  listener is added before boot's (which goes to the campaign) and takes the click when the board
   *  was opened from the menu. */
  wire(): void {
    const g = this.g;
    this.watchBackdrop();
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
      // opened from the menu: back to it, and boot's listener never hears this click. Not toMenu:
      // the menu's demo match has played on behind the board and is not started over.
      e.stopImmediatePropagation();
      g.boardFromMenu = false;
      g.sound.play('tap');
      g.menuPanel();
    });
  }

  /** Tells the camera where the lobby's buttons are now (none while the lobby is hidden). */
  private measure(): void {
    const cam = this.g.renderer.cam;
    if ($('menu').classList.contains('hidden')) {
      cam.demoAvoid = [];
      cam.demoBeside = [];
      return;
    }
    const boxes = MENU_PARTS.map((q) => {
      const e = document.querySelector(q);
      if (!e) return { x: 0, y: 0, w: 0, h: 0 };
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    cam.demoAvoid = avoidRects(boxes);
    cam.demoBeside = avoidRects(boxes.slice(0, MENU_BODY), BESIDE_PAD);
  }

  /** A measure on the next frame, one however many asked for it. */
  private later = (): void => {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.measure();
    });
  };

  /** Keeps the camera told where the lobby's buttons are: on a resize, when the lobby or a part of
   *  it shows or hides, and when its rise-in animation settles (a box measured mid-rise is 16 px low). */
  private watchBackdrop(): void {
    const menu = $('menu');
    window.addEventListener('resize', this.later);
    menu.addEventListener('animationend', this.later);
    new MutationObserver(this.later).observe(menu, { attributes: true, attributeFilter: ['class'], subtree: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(this.later);
      for (const q of MENU_PARTS) {
        const e = document.querySelector(q);
        if (e) ro.observe(e);
      }
    }
    this.later();
  }
}
