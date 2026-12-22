// The page the game opens on: how far the player is, the button that goes on from there, and at the
// right what waits beside the matches. The still board shows through between them (home.css).

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { cartIcon } from '../idle/cartIcon';
import { el, fill } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelId } from '../ui/panelList';
import { SideRail, type RailItem } from '../ui/SideRail';
import { ChapterCentre } from './ChapterCentre';
import type { HomeCentre } from './HomeCentre';
import type { HomeDoor } from './HomeDoor';
import { TierCentre } from './TierCentre';

interface Entry {
  readonly sys: SystemId;
  readonly panel: PanelId;
  readonly icon: (hub: MetaHub) => IconName;
  readonly label: () => string;
}

/** The right side, top to bottom: each shows from the day its system opens. */
const RIGHT: readonly Entry[] = [
  { sys: 'tasks', panel: 'tasks', icon: () => 'in_tasks', label: () => M('ui.sys.tasks') },
  { sys: 'idle', panel: 'idle', icon: (hub) => cartIcon(hub.registry.get('idle').load()), label: () => M('ui.sys.idle') },
  { sys: 'recruit', panel: 'recruit', icon: () => 'in_recruit', label: () => M('ui.sys.recruit') },
];
/** How often the dots and the cart are looked at again while the page is up (ms). */
const LOOK_MS = 5000;

export class BattlePage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly hub: MetaHub, private readonly door: HomeDoor) {}

  build(ctx: PanelCtx): void {
    const { bus } = this.hub, open = (id: PanelId): void => ctx.open(id);
    const rail = new SideRail('right', this.entries(), (k) => open(k as PanelId));
    let arena: boolean | null = null, mid: HomeCentre;
    const box = el('div', 'm-home-mid');
    const draw = (): void => {
      const now = this.hub.gate.open('arena');
      if (now !== arena) {
        arena = now;
        mid = now ? new TierCentre(this.hub, this.door, open) : new ChapterCentre(this.hub, this.door);
        fill(box, mid.el);
        const second = mid.second(), main = new MetaButton(mid.main()).el;
        main.dataset.main = '';
        main.classList.add('m-home-play');
        fill(ctx.foot, second && new MetaButton(second).el, main);
      } else mid.draw();
      const items = this.entries();
      rail.set(items);
      // by name, for the guides (guideSteps.ts)
      items.forEach((it, i) => ((rail.el.children[i] as HTMLElement).dataset.entry = it.key));
    };
    draw();
    ctx.body.append(el('div', 'm-home-battle', box, rail.el));
    const stop = this.window(ctx.body, box);
    const timer = setInterval(draw, LOOK_MS);
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), () => clearInterval(timer), stop];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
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

  private entries(): RailItem[] {
    const { hub } = this;
    return RIGHT.filter((e) => hub.gate.open(e.sys)).map((e) => ({ key: e.panel, icon: e.icon(hub), label: e.label(), dot: hub.dots(e.sys) }));
  }
}
