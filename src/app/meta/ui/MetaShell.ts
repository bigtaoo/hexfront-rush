// The meta screens put together: the five pages with the bar over them and the bar under them, the
// panels over the pages, the words, the fit and the keys. This is all that `home` has to know of the
// kit to hang it into the menu (docs/meta/kit.md, "The shell").

import './looks';
import type { Cue } from '../../audio';
import { el } from './el';
import { MetaFit } from './MetaFit';
import { MetaKeys } from './MetaKeys';
import { M, metaLang } from './MetaLang';
import { PageBar, type PageStates } from './PageBar';
import type { PanelBook } from './PanelBook';
import { PanelLayer } from './PanelLayer';
import { PAGE_PANEL, type PageId, type PanelId } from './panelList';
import { EXIT_MS, PanelStack } from './PanelStack';
import { RewardTile } from './RewardTile';
import { SecondClock } from './SecondClock';
import { TopBar, type TopState } from './TopBar';

export interface ShellOpts {
  book: PanelBook;
  sound?: (cue: Cue, vol?: number) => void;
  /** A page was turned to. */
  onPage?: (page: PageId) => void;
  /** A panel came up over the page or went. */
  onOver?: () => void;
}

export class MetaShell {
  /** The panels over the page; also usable with the pages hidden (over the results). */
  readonly stack: PanelStack;
  /** Told of a page the player turned to, once it is in, with what its build took (ms). */
  turned: ((page: PageId, ms: number) => void) | null = null;
  private readonly shell: HTMLElement;
  private readonly stage = el('main', 'm-stage');
  private readonly top = new TopBar(() => this.stack.open('commander'));
  private readonly bar = new PageBar((id) => this.go(id));
  private readonly fit: MetaFit;
  private readonly keys = new MetaKeys({
    root: () => this.stack.top?.frame.el ?? (this.open ? this.shell : null),
    back: () => this.back(),
    turn: (step) => !this.stack.depth && this.go(this.bar.beside(step)),
  });
  private readonly unwatch: () => void;
  private layer: PanelLayer | null = null;
  private page: PageId = 'battle';
  private open = false;
  /** Anything of this is on the screen. */
  private busy = false;

  /** Fetches the words, then puts the (still hidden) shell into `host` (index.html #meta). */
  static async mount(host: HTMLElement, o: ShellOpts): Promise<MetaShell> {
    await metaLang.load();
    return new MetaShell(host, o);
  }

  private constructor(private readonly host: HTMLElement, private readonly o: ShellOpts) {
    this.stack = new PanelStack({
      book: o.book,
      sound: o.sound,
      byKey: () => this.keys.byKey,
      turn: (id) => this.toPage(id),
      onChange: (depth, covered) => {
        this.under(depth, covered);
        o.onOver?.();
      },
    });
    this.shell = el('div', 'm-shell hidden', this.top.el, this.stage, this.bar.el);
    host.classList.add('m-root', 'hidden');
    host.append(this.shell, this.stack.el);
    RewardTile.about = (r) => this.stack.info(r);
    this.fit = new MetaFit(host);
    SecondClock.page.show(false); // not up yet
    this.unwatch = metaLang.watch(() => this.redraw());
  }

  /** The pages are up. */
  get shown(): boolean {
    return this.open;
  }

  get current(): PageId {
    return this.page;
  }

  /** Puts the pages up, at `page` or where the player was. Built anew: a match may have changed all of it. */
  show(page: PageId = this.page): void {
    this.open = true;
    this.shell.classList.remove('hidden');
    this.turn(page);
    this.under(this.stack.depth, false);
  }

  /** Takes pages and panels off the screen: a match, or one of the game's own panels, comes. */
  hide(): void {
    this.open = false;
    this.shell.classList.add('hidden');
    this.stack.closeAll();
    this.leave();
    this.under(0, false);
  }

  /** Turns to a page, or says why not. */
  go(page: PageId): void {
    const why = this.bar.locked(page);
    if (why) return this.stack.toast(why, 'slot_locked');
    if (page === this.page && this.layer) return;
    this.o.sound?.('tap');
    this.turn(page, (ms) => this.turned?.(page, ms));
    this.o.onPage?.(page);
  }

  /** Opens a panel over the page; the ones that are pages are turned to. */
  openPanel(id: PanelId, arg?: unknown): void {
    this.stack.open(id, arg);
  }

  /** The same from a page and from a panel over it: what is over the page goes. */
  private toPage(id: PanelId): boolean {
    const page = (Object.keys(PAGE_PANEL) as PageId[]).find((p) => PAGE_PANEL[p] === id);
    if (!page || !this.open) return false;
    this.stack.closeAll();
    this.go(page);
    return true;
  }

  /** What the bar at the top says; what is left out stays. */
  setTop(s: Partial<TopState>): void {
    this.top.set(s);
  }

  /** Red dots and locks of the page bar; what is left out stays. */
  setPages(s: PageStates): void {
    this.bar.set(this.page, s);
  }

  /** The page's content again, where it is (a claim on another panel changed it). */
  refresh(): void {
    this.layer?.rebuild();
  }

  /** Tells the page that time has passed, a panel over it or not. */
  tick(): void {
    this.layer?.tick();
  }

  /** For good: the showcase and the tests. */
  destroy(): void {
    this.hide();
    this.unwatch();
    this.shell.remove();
    this.stack.el.remove();
  }

  private back(): void {
    if (!this.stack.close() && this.page !== 'battle') this.go('battle');
  }

  private turn(page: PageId, onIn?: (ms: number) => void): void {
    this.leave();
    this.page = page;
    this.bar.set(page);
    const id = PAGE_PANEL[page];
    const layer = new PanelLayer({ id, layout: 'page', title: () => M(`ui.page.${page}`) }, {
      open: (to, arg) => this.openPanel(to, arg),
      toast: (s, ico) => this.stack.toast(s, ico),
      confirm: (q) => this.stack.confirm(q),
      gain: (r, title) => this.stack.gain(r, title),
      info: (what) => this.stack.info(what),
      sound: (cue, vol) => this.stack.sound(cue, vol),
    }, () => undefined);
    this.layer = layer;
    const filled = layer.fill(this.o.book.maker(id));
    this.stage.replaceChildren(layer.frame.el);
    void filled.then((ok) => {
      if (!ok) return this.layer === layer && this.missing(page);
      layer.shown();
      onIn?.(layer.ms);
    });
  }

  /** A page could not be made (its chunk did not come): a word, and the battle page instead of an
   *  empty one (D678). */
  private missing(page: PageId): void {
    this.stack.toast(M('ui.failed'));
    if (page === 'battle') return;
    this.turn('battle');
    this.o.onPage?.('battle');
  }

  private leave(): void {
    this.layer?.drop();
    this.layer = null;
    this.stage.replaceChildren();
  }

  /** Something came up or went: what lies under it, and whether anything needs the fit and the keys. */
  private under(depth: number, covered: boolean): void {
    this.shell.toggleAttribute('inert', depth > 0);
    this.shell.classList.toggle('m-under', covered);
    this.top.hold(!this.open || depth > 0);
    const any = this.open || depth > 0;
    if (any === this.busy) return;
    this.busy = any;
    SecondClock.page.show(any);
    // it lets taps through at once, and goes a moment later: the last panel still fades
    this.host.toggleAttribute('inert', !any);
    if (any) this.host.classList.remove('hidden');
    else setTimeout(() => !this.busy && this.host.classList.add('hidden'), EXIT_MS);
    if (any) {
      this.fit.start();
      this.keys.start();
    } else {
      this.fit.stop();
      this.keys.stop();
    }
  }

  private redraw(): void {
    this.top.redraw();
    this.bar.draw();
    this.refresh();
    this.stack.rebuild();
  }
}
