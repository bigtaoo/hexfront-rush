// The way to the gear from the city's page: a card with how many of the six places are filled. Not there
// until the gear is open to the player.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { M } from '../ui/MetaLang';

export class GearEntry {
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
    this.el.classList.toggle('hidden', !this.hub.gate.open('gear'));
  }

  private says(): BannerOpts {
    const { hub } = this, { bag } = hub.registry.get('gear');
    const n = E.does.filter((_, slot) => bag.worn(slot)).length;
    return {
      key: 'gear', icon: 'in_gear', title: M('ui.sys.gear'), right: `${n}/${E.slots}`, dot: hub.dots('gear') > 0,
      sub: bag.full ? M('gear.bagFull') : bag.low ? M('gear.near', { n: bag.room }) : M('gear.entry'),
    };
  }
}
