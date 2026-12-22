// The new home: the kit's shell hung into the game, the home's own pages in it, and the bars kept
// true. A chunk of its own, with every system's panels in it; HomeLink.ts is what asks for it.

import type { Panel } from '../../dom';
import type { Game } from '../../game';
import type { MetaHub } from '../core/metaHub';
import { MetaShell } from '../ui/MetaShell';
import { metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import type { PageId, PanelId } from '../ui/panelList';
import { AdventurePage } from './AdventurePage';
import { BattlePage } from './BattlePage';
import { CareerPanel } from './CareerPanel';
import { HomeBars } from './HomeBars';
import { HomeDoor } from './HomeDoor';
import { HomeGuide } from './HomeGuide';
import { StorePage } from './StorePage';
import './home.css';

/** How often the red dots are asked for again while the pages are up (ms): some come with the time
 *  (the mine is full, a free pull is back), and no event says so. */
const DOTS_MS = 5000;
/** On the shell's host while the battle page is up: the board shows through it (home.css). */
const WINDOW = 'm-homeBoard';
/** The game's screens the career panel leads to; coming back from one, it is open again. */
const FROM_CAREER: ReadonlySet<Panel | null> = new Set<Panel | null>(['settings', 'codex', 'ach', 'board', 'howto']);

export class HomeScreen {
  private readonly bars: HomeBars;
  private readonly guide: HomeGuide;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** A panel has come up by itself since the home did: one each time (D536). */
  private greeted = false;
  /** Opened again when the pages are next up. */
  private again: PanelId | null = null;

  /** Fetches the words and builds the shell, hidden. `touch`: the board shows through anew. */
  static async make(g: Game, touch: () => void, host: HTMLElement = document.getElementById('meta')!): Promise<HomeScreen> {
    const book = PanelBook.found(g);
    const door = new HomeDoor(g);
    let turned: (page: PageId) => void = () => {};
    HomeScreen.pages(book, g.hub, door);
    const shell = await MetaShell.mount(host, { book, sound: (cue, vol) => g.sound.play(cue, vol), onPage: (p) => turned(p) });
    const home = new HomeScreen(shell, book, g.hub, host, touch);
    turned = (p) => home.turned(p);
    return home;
  }

  /** The panels that are the home's own. The shop's page is one until the shop itself
   *  comes with its own. */
  static pages(book: PanelBook, hub: MetaHub, door: HomeDoor): void {
    book.add({
      home: () => new BattlePage(hub, door, book),
      'home.adventure': () => new AdventurePage(hub, door, book),
      'home.career': () => new CareerPanel(hub, door),
    });
    if (!book.has('shop')) book.add({ shop: () => new StorePage(hub) });
  }

  private constructor(readonly shell: MetaShell, private readonly book: PanelBook, private readonly hub: MetaHub, private readonly host: HTMLElement, private readonly touch: () => void) {
    this.bars = new HomeBars(shell, hub);
    this.guide = new HomeGuide(host, shell, hub);
    const { bus } = hub, again = (): void => this.look();
    for (const e of ['open', 'day', 'grant', 'spend', 'level', 'unitUp', 'buildUp'] as const) bus.on(e, again);
    bus.on('open', () => this.greet());
    metaLang.watch(again);
  }

  /** Up, on the page the player was on last. */
  show(): void {
    this.bars.draw();
    this.shell.show();
    this.turned(this.shell.current);
    const { again } = this;
    this.again = null;
    this.greeted = false;
    if (again) this.shell.stack.open(again);
    this.greet();
    this.guide.arrive();
    this.timer ??= setInterval(() => this.look(), DOTS_MS);
  }

  /** The way on from the tutorial is by the home: there is a troop to raise. */
  get lesson(): boolean {
    return this.guide.lesson;
  }

  /** Off the screen: `to` is what comes instead. */
  hide(to: Panel | null): void {
    if (this.shell.shown) this.again = FROM_CAREER.has(to) && this.shell.stack.top?.id === 'home.career' ? 'home.career' : null;
    this.shell.hide();
    this.guide.leave();
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  /** The panel a system wants the player to see first, if any does: as soon as the home is up, or
   *  when the host's save comes in later. A guide waits until that is closed. */
  private greet(): void {
    const { shell: { shown, stack }, hub } = this;
    if (!shown || stack.top || this.greeted) return;
    const panel = hub.registry.greets(hub.save, hub.clock.moment());
    if (!panel || !this.book.has(panel)) return;
    this.greeted = true;
    stack.open(panel);
  }

  private look(): void {
    if (!this.shell.shown) return;
    this.bars.draw();
    this.guide.look();
  }

  private turned(page: PageId): void {
    this.guide.turned();
    this.host.classList.toggle(WINDOW, page === 'battle');
    this.touch();
  }
}
