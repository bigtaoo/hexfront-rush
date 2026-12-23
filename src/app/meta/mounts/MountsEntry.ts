// The way to the mounts from the city's page: a card with who leads the riding team, or how to get
// the first one, and its dot. Not there until the mounts are open to the player.

import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { M } from '../ui/MetaLang';
import { mountTitle } from './mountText';

export class MountsEntry {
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
    this.el.classList.toggle('hidden', !this.hub.gate.open('mounts'));
  }

  private says(): BannerOpts {
    const stable = this.hub.registry.get('mounts').stable(), lead = stable.at(stable.team()[0]!);
    return {
      key: 'mounts',
      icon: 'in_mounts',
      title: M('ui.sys.mounts'),
      sub: lead ? mountTitle(lead) : M('mounts.none'),
      dot: this.hub.dots('mounts') > 0,
    };
  }
}
