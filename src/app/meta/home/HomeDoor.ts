// What the home's pages may do with the game: start something, or go to one of its own screens. One
// place, so a page needs no Game to be tested, and a way out of the home is spelled once.

import { chapterOfNext } from '../../campaignUi';
import { dayNumber, nextStage, SKIRMISH, STAGES_PER_CHAPTER } from '../../campaign';
import { $ } from '../../dom';
import type { Game } from '../../game';
import type { Rect } from '../../../view/backdropFrame';

/** The old lobby's buttons to the game's own screens. Their wiring (and their count in the telemetry)
 *  is the one the old menu uses: the career panel presses them, it does not repeat what they do. */
export type OldButton = 'codexBtn' | 'achBtn' | 'menuBoardBtn' | 'setBtn' | 'howBtn' | 'onlineBtn';

export class HomeDoor {
  constructor(private readonly g: Game) {}

  /** The main button: the tutorial until it is played, then the brief of the stage to be won next. */
  play(): void {
    const { g } = this;
    this.count('campaign');
    if (!g.save.tutorialDone) return g.startMatch();
    const id = nextStage(g.save.stages);
    this.g.sound.unlock();
    // the way back from the brief's stage, and what "next" goes on from
    g.chapter = Math.floor(id / STAGES_PER_CHAPTER);
    g.hardMode = false;
    g.hub.registry.get('elite').screens.on = false;
    g.screens.brief({ kind: 'stage', id });
  }

  /** The chapter map, at the chapter being played. */
  map(): void {
    this.tap();
    this.count('campaign');
    this.g.hub.registry.get('elite').screens.on = false;
    this.g.screens.campaign(chapterOfNext(this.g.save));
  }

  /** The chapter map of the elite stages, at the chapter of the next one. */
  elite(): void {
    const elite = this.g.hub.registry.get('elite');
    this.tap();
    this.count('elite');
    elite.screens.on = true;
    this.g.screens.campaign(elite.chapter());
  }

  daily(): void {
    this.count('daily');
    this.g.sound.unlock();
    this.g.screens.brief({ kind: 'daily', day: this.today });
  }

  /** A quick match at once, at this difficulty, which is kept for the next. */
  quick(level: number): void {
    const { g } = this;
    this.tap();
    this.count('quick');
    g.save.skirmish = Math.min(SKIRMISH.length - 1, Math.max(0, level));
    g.persist();
    g.launch.start({ kind: 'quick' });
  }

  press(id: OldButton): void {
    $(id).click();
  }

  /** The button is there for this player on this platform (campaignUi.ts menuHidden decides it). */
  has(id: OldButton): boolean {
    return !$(id).classList.contains('hidden');
  }

  /** The day the daily challenge is of: the game's own count of days, not the meta clock's. */
  get today(): number {
    return dayNumber(Date.now());
  }

  /** The part of the screen the battle page leaves to the board (screen px): the backdrop's camera
   *  frames the castles in it (backdropFrame.ts holdFrame). */
  hold(part: Rect): void {
    this.g.renderer.cam.demoHold = part;
    this.g.meta.home.board.touch();
  }

  /** The old menu's own names for the same ways in (funnel.ts MENU_TARGETS), so the two compare;
   *  'elite' is the home's own, the old menu has no such button. */
  private count(target: string): void {
    this.g.tele.menu(target, 'menu', this.g.save.sessions);
  }

  private tap(): void {
    this.g.sound.unlock();
    this.g.sound.play('tap');
  }
}
