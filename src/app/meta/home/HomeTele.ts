// What is told of the home (D650), and what hangs the rest of the meta game's events on it: the panels
// and pages (PanelTele), what has opened (GateTele), the ads' offers (AdSight). In the first load with
// HomeLink, which tells it when the menu is come to, when something stands there, and when it is left.
//
//   home_ready {ms, fallback}   once a page: the menu's first full draw, from the end of the start or
//                               from when the menu was come to, whichever is later; fallback: the old
//                               menu stood in (HomeLink WAIT_MS)
//   home_leave {to, sec, long, longest}   the end of a visit: where to ('match' or the game's panel),
//                               its length, the long tasks in it and the longest of them (ms), both -1
//                               where the browser does not tell. Not for a home passed through undrawn

import type { Panel } from '../../dom';
import type { Game } from '../../game';
import { LoadMarks } from '../../loadMarks';
import type { MetaAd } from '../core/economy/ads';
import { AdSight } from './AdSight';
import { GateTele } from './GateTele';
import type { HomeScreen } from './HomeScreen';
import { LongTasks } from './LongTasks';
import { PanelTele } from './PanelTele';

/** home_leave sent in one session. */
export const MAX_LEAVES = 8;

export class HomeTele {
  private readonly gate: GateTele;
  private readonly panels: PanelTele;
  private readonly sight: AdSight;
  private readonly tasks = new LongTasks();
  private shell: HomeScreen['shell'] | null = null;
  /** When the menu was come to; null: it is not up. */
  private since: number | null = null;
  /** What stands there has been asked for, and has been drawn. */
  private stands = false;
  private drawn = false;
  private fallback = false;
  /** The page was out of sight since: nothing is drawn then, and no time means anything. */
  private away = false;
  private timed = false;
  private leaves = 0;

  constructor(
    private readonly g: Game,
    private readonly frame: (f: () => void) => void = (f) => void requestAnimationFrame(f),
    /** When the start was over (ms on performance.now's clock); null: it is not yet. */
    private readonly ready: () => number | null = LoadMarks.readyAt,
  ) {
    const { hub } = g;
    this.gate = new GateTele(hub);
    this.panels = new PanelTele((name, data) => hub.track(name, data), () => this.where.page || g.state);
    this.sight = new AdSight((p) => g.ads.tele.offer(p));
  }

  /** Once, with the game made. */
  wire(): void {
    this.gate.wire();
    this.g.hub.bus.on('ad', ({ placement, free }) => free && this.g.ads.tele.free(placement as MetaAd));
    document.addEventListener('visibilitychange', () => void (this.away ||= document.hidden));
  }

  /** The new home has been made. */
  hang({ shell }: HomeScreen): void {
    this.shell = shell;
    const { stack } = shell;
    stack.opened = (o) => {
      this.panels.opened(o);
      if (stack.top?.id === o.id) this.sight.watch(o.id, stack.top.frame.el);
    };
    shell.turned = (page, ms) => this.panels.turned(page, ms);
  }

  /** The page of the home that is up and the panel on top, for page_hidden; '' for none. */
  get where(): { page: string; panel: string } {
    const { shell } = this;
    return { page: shell?.shown ? shell.current : '', panel: shell?.stack.top?.id ?? '' };
  }

  /** The menu is come to, whether or not there is one to show yet. */
  came(): void {
    this.since = performance.now();
    this.stands = this.drawn = false;
    this.away = document.hidden;
    this.tasks.start();
  }

  /** Something stands there: the new home, or the old menu in its place. */
  up(fallback: boolean): void {
    const { since } = this;
    if (since === null || this.stands) return;
    this.stands = true;
    this.fallback = fallback;
    // the frame after the next: the next one draws it
    this.frame(() => this.frame(() => this.since === since && this.draw(since)));
    this.gate.look();
  }

  /** Something else is shown; null: the match. */
  left(to: Panel | null): void {
    const { since } = this;
    this.since = null;
    if (since === null) return;
    const tasks = this.tasks.stop();
    if (!this.drawn || this.fallback || this.leaves >= MAX_LEAVES) return;
    this.leaves++;
    this.g.hub.track('home_leave', { to: to ?? 'match', sec: Math.round((performance.now() - since) / 1000), ...tasks });
  }

  private draw(since: number): void {
    this.drawn = true;
    if (this.timed || this.away) return;
    this.timed = true;
    this.g.hub.track('home_ready', { ms: Math.round(performance.now() - Math.max(since, this.ready() ?? 0)), fallback: this.fallback });
  }
}
