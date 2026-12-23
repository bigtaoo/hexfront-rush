// The way to the talents from the city's page: a card with the points waiting, or, once all are spent,
// where they went. Not there until the talents are open to the player.

import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { M } from '../ui/MetaLang';
import { dotted } from '../ui/words';
import { lineName } from './nodeWords';
import { LINES, TalentTree } from './talentTree';

export class TalentEntry {
  private readonly card: BannerCard;

  constructor(private readonly hub: MetaHub, onTap: () => void) {
    this.card = new BannerCard(this.says(), onTap);
    this.draw();
  }

  get el(): HTMLElement {
    return this.card.el;
  }

  draw(): void {
    this.card.set(this.says());
    this.el.classList.toggle('hidden', !this.hub.gate.open('talent'));
  }

  private says(): BannerOpts {
    const talent = this.hub.registry.get('talent'), free = talent.free(), points = talent.points();
    const spent = LINES.map((_, line) => ({ line, n: TalentTree.spent(points, line) })).filter(({ n }) => n > 0);
    return {
      key: 'talent',
      icon: 'in_talent',
      title: M('ui.sys.talent'),
      sub: free > 0 || !spent.length ? M('talent.free') : dotted(spent.map(({ line, n }) => `${lineName(line)} ${n}`)),
      right: free > 0 ? String(free) : '',
      dot: this.hub.dots('talent') > 0,
    };
  }
}
