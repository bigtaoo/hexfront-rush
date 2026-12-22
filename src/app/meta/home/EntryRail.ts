// One side of the battle page: the kit's rail over the home's list of entries (homeEntries.ts), each
// with its dot and, where it runs out, its countdown.

import type { MetaHub } from '../core/metaHub';
import { Countdown } from '../ui/Countdown';
import type { PanelBook } from '../ui/PanelBook';
import type { PanelId } from '../ui/panelList';
import { SideRail, type RailItem } from '../ui/SideRail';
import type { HomeEntry } from './homeEntries';

export class EntryRail {
  private readonly rail: SideRail;
  /** One a panel for the page's life: the rail fills its buttons anew at every look. */
  private readonly clocks = new Map<PanelId, Countdown>();

  constructor(side: 'left' | 'right', private readonly list: readonly HomeEntry[], private readonly hub: MetaHub, private readonly book: Pick<PanelBook, 'has'>, open: (id: PanelId) => void) {
    this.rail = new SideRail(side, [], (k) => open(k as PanelId));
    this.draw();
  }

  get el(): HTMLElement {
    return this.rail.el;
  }

  draw(): void {
    const { hub, el } = this;
    const there = this.list.filter((e) => hub.gate.open(e.sys) && this.book.has(e.panel) && (e.when?.(hub) ?? true));
    const items = there.map((e) => this.item(e));
    this.rail.set(items);
    // by name, for the guides (guideSteps.ts)
    items.forEach((it, i) => ((el.children[i] as HTMLElement).dataset.entry = it.key));
  }

  private item(e: HomeEntry): RailItem {
    const { hub } = this;
    return { key: e.panel, icon: e.icon(hub), label: e.label(), dot: e.dot ? e.dot(hub) : hub.dots(e.sys), clock: e.until && this.clock(e.panel, e.until(hub)) };
  }

  private clock(id: PanelId, until: number): HTMLElement {
    const old = this.clocks.get(id);
    if (old) old.set({ until });
    else this.clocks.set(id, new Countdown({ until, now: () => this.hub.clock.now(), onEnd: () => this.draw() }));
    return this.clocks.get(id)!.el;
  }
}
