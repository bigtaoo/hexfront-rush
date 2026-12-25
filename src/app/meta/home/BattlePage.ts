// The page the game opens on: how far the player is, the button that goes on from there, and at the
// sides what waits beside the matches (homeEntries.ts). The still board shows through between them (home.css).

import type { MetaHub } from '../core/metaHub';
import { Checkout } from '../shop/Checkout';
import { el, fill } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelBook } from '../ui/PanelBook';
import type { PanelId } from '../ui/panelList';
import { Subs } from '../ui/Subs';
import { ChapterCentre } from './ChapterCentre';
import { EntryRail } from './EntryRail';
import type { HomeCentre } from './HomeCentre';
import type { HomeDoor } from './HomeDoor';
import { LEFT, RIGHT } from './homeEntries';
import { SaveNote } from './SaveNote';
import { TierCentre } from './TierCentre';
import { TodayLine } from './TodayLine';

/** How often the dots and the cart are looked at again while the page is up (ms). */
const LOOK_MS = 5000;

export class BattlePage implements MetaPanel {
  private readonly subs = new Subs();

  constructor(private readonly hub: MetaHub, private readonly door: HomeDoor, private readonly book: Pick<PanelBook, 'has'>) {}

  build(ctx: PanelCtx): void {
    const { bus } = this.hub, open = (id: PanelId): void => ctx.open(id);
    const rails = [new EntryRail('left', LEFT, this.hub, this.book, open), new EntryRail('right', RIGHT, this.hub, this.book, open)];
    let arena: boolean | null = null, mid: HomeCentre;
    const box = el('div', 'm-home-mid'), today = new TodayLine(this.hub), unsaved = new SaveNote();
    const draw = (): void => {
      const now = this.hub.gate.open('arena');
      if (now !== arena) {
        arena = now;
        mid = now ? new TierCentre(this.hub, this.door, open) : new ChapterCentre(this.hub, this.door);
        fill(box, unsaved.el, mid.el, today.el);
        const second = mid.second(), main = new MetaButton(mid.main()).el;
        main.dataset.main = '';
        main.classList.add('m-home-play');
        fill(ctx.foot, second && new MetaButton(second).el, main);
      } else mid.draw();
      today.draw();
      unsaved.draw();
      for (const r of rails) r.draw();
    };
    draw();
    ctx.body.append(el('div', 'm-home-battle', box, ...rails.map((r) => r.el)));
    // an entry of something for sale waits for the host to have named its price
    void this.hub.till.prices().then(() => ctx.alive && draw());
    // what was paid for and came by itself is shown by whichever is up, this or the shop
    const desk = new Checkout(this.hub.registry.get('shop'), ctx);
    void desk.late();
    const stop = this.window(ctx.body, box);
    const timer = setInterval(draw, LOOK_MS);
    this.subs
      .on(bus, ['open'], () => { draw(); void desk.late(); })
      .on(bus, ['grant', 'spend', 'day'], draw)
      .on(bus, ['saveFail'], () => unsaved.draw())
      .on(bus, ['late'], () => void desk.late())
      .add(() => clearInterval(timer), stop);
  }

  drop(): void {
    this.subs.drop();
  }

  /** Keeps the camera told of the part between the top bar and the plaque: the screen turned, a word
   *  that wraps, another centre. */
  private window(body: HTMLElement, box: HTMLElement): () => void {
    if (typeof ResizeObserver === 'undefined') return () => {};
    const seen = new ResizeObserver(() => {
      const all = body.getBoundingClientRect(), under = box.getBoundingClientRect();
      if (under.top > all.top) this.door.hold({ x: all.left, y: all.top, w: all.width, h: under.top - all.top });
    });
    seen.observe(body);
    seen.observe(box);
    return () => seen.disconnect();
  }
}
