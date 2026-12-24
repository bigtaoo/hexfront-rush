// The game's end of the new home (docs/meta/home.md): what of it is in the first load. The shell, the
// pages and every system's panels are a chunk of their own (HomeScreen.ts), asked for only where the
// meta game is on; with it off nothing here does anything and nothing is fetched.
//
// The game goes on knowing one menu: Game.show('menu') and the state 'menu' mean what they always did.
// This is told of every panel shown (`shown`) and puts the shell up where the menu would be, so every
// way back to the menu comes to the new home without knowing of it. The old menu is still there under
// it, not drawn, and stands in when the chunk does not come: a player is never left without a way in.

import { nextStage } from '../../campaign';
import { matchConfig } from '../../campaignUi';
import type { Panel } from '../../dom';
import type { Game } from '../../game';
import { lazy } from '../../lazy';
import type { PanelId } from '../ui/panelList';
import type { HomeScreen } from './HomeScreen';
import { HomeTele } from './HomeTele';
import { StillBoard } from './StillBoard';

type Chunk = () => Promise<typeof import('./HomeScreen')>;

/** How long a player who is to see the menu waits for the new home before the old one stands in (ms). */
export const WAIT_MS = 8000;
/** On <body> while the new home is the menu: index.html hides the old one by it. */
const LIVE = 'newHome';

export class HomeLink {
  /** The game's own fetch of the chunk; boot starts it early (`HomeLink.fetch`). */
  static readonly fetch: Chunk = () => lazy(() => import('./HomeScreen'), 'home');

  readonly board: StillBoard;
  private screen: HomeScreen | null = null;
  private coming: Promise<boolean> | null = null;
  /** The old menu stands in, until the menu is next come to. */
  private old = false;
  private at: Panel | null = null;
  private briefHere = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** What is told of it; made with the wiring, which is after the hub. */
  private tele: HomeTele | null = null;

  constructor(private readonly g: Game, private readonly chunk: Chunk = HomeLink.fetch) {
    this.board = new StillBoard(() => {
      const { width, height } = g.app.canvas, { cam, scale } = g.renderer.cam;
      // to a hundredth of a unit: the glide closes in on its end for ever
      return [width, height, cam?.x.toFixed(2), cam?.y.toFixed(2), scale.toFixed(2)].join();
    });
  }

  /** Once, with the game made. */
  wire(): void {
    if (!this.on) return;
    this.board.listen(this.g.app.canvas, document, window);
    this.tele = new HomeTele(this.g);
    this.tele.wire();
    void this.load();
  }

  /** This build and page have the new home. */
  get on(): boolean {
    return this.g.hub.gate.on;
  }

  /** The new home is the menu now (or will be in a moment): the old one is not shown. */
  get live(): boolean {
    return this.on && !this.old;
  }

  /** Nothing is played behind the menus: no match of the computer's with itself, whatever panel of
   *  theirs is up. Where the old menu stands in, its demo match runs as it always did. */
  get still(): boolean {
    return this.live && this.g.mode === 'demo';
  }

  /** And the still board needs no drawing either: Game.frame and the frame loop pass over it. */
  get asleep(): boolean {
    return this.still && this.board.settled;
  }

  /** The brief on the screen was opened from the home, not from the chapter map: its way back. */
  get briefed(): boolean {
    return this.live && this.briefHere;
  }

  /** The first troop can be raised and the player has not been shown how: from the tutorial's results
   *  the way on is the home, not the next brief. */
  get lesson(): boolean {
    return this.live && !!this.screen?.lesson;
  }

  /** The panels over the page, also over the results with the pages hidden; null until it is there. */
  get stack(): HomeScreen['shell']['stack'] | null {
    return this.screen?.shell.stack ?? null;
  }

  /** The home's page that is up and the panel on top, as page_hidden names them; '' for none. */
  get where(): HomeTele['where'] {
    return this.tele?.where ?? { page: '', panel: '' };
  }

  /** Opens a panel from outside the home (the results' cards). False: there is nothing to open it in. */
  async open(id: PanelId, arg?: unknown): Promise<boolean> {
    if (!this.on || !(await this.load())) return false;
    this.screen!.shell.stack.open(id, arg);
    return true;
  }

  /** The board behind the menus: the field of the stage to be played next, as it stands before the
   *  first move. Null where the demo match plays. */
  scene(): ReturnType<typeof matchConfig> | null {
    if (!this.live) return null;
    this.board.touch();
    const id = nextStage(this.g.save.stages);
    return matchConfig({ kind: 'stage', id }, this.g.save, 1);
  }

  /** What the start waits for before its loading screen goes: nothing for a first visit, which goes
   *  on into the tutorial. Never rejects and never takes longer than WAIT_MS. */
  async ready(): Promise<void> {
    if (!this.on || !this.g.save.tutorialDone) return;
    await Promise.race([this.load(), new Promise((r) => setTimeout(r, WAIT_MS))]);
  }

  /** Fetches the home; true once it is there. A fetch that failed is tried again by the next call. */
  load(): Promise<boolean> {
    return (this.coming ??= this.make().catch((e: unknown) => {
      console.warn('[hexfront] the home did not load', e);
      this.coming = null;
      return false;
    }));
  }

  /** The game has shown `panel` (null: the match). */
  shown(panel: Panel | null): void {
    if (!this.on) return;
    const from = this.at;
    this.at = panel;
    this.briefHere = panel === 'brief' && (from === 'menu' || (from === 'brief' && this.briefHere));
    this.board.touch();
    if (panel !== 'menu') {
      this.rest();
      this.tele?.left(panel);
      this.screen?.hide(panel);
      return;
    }
    if (from !== 'menu') this.tele?.came();
    // come to anew: another try, whatever stood here before
    if (from !== 'menu' && this.old) {
      this.old = false;
      // the board there is the old menu's demo match, stopped where it had got to: the field instead
      this.g.newDemo();
    }
    this.enter();
  }

  private async make(): Promise<boolean> {
    const { HomeScreen } = await this.chunk();
    this.screen = await HomeScreen.make(this.g, this.board.touch);
    this.tele?.hang(this.screen);
    // not under the player's finger: the old menu, once it stands, stays until the menu is next come to
    if (this.at === 'menu' && !this.old) this.enter();
    return true;
  }

  private enter(): void {
    this.rest();
    document.body.classList.toggle(LIVE, !this.old);
    if (this.old) return;
    if (this.screen) {
      this.screen.show();
      this.tele?.up(false);
      return;
    }
    // on its way: the old menu if it fails, or if it takes too long
    const give = (): void => {
      if (this.screen || this.at !== 'menu') return;
      this.old = true;
      document.body.classList.remove(LIVE);
      this.rest();
      this.tele?.up(true);
      // the board that stood still is a demo match again, one the player sees from its beginning
      this.g.newDemo();
    };
    this.timer = setTimeout(give, WAIT_MS);
    void this.load().then((ok) => ok || give());
  }

  private rest(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
