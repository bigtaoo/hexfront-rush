// The way to the relics from the troops' page: a card with the one that goes along. Not there until the
// relics are open to the player.

import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { M } from '../ui/MetaLang';
import { relicIcon, relicName } from './relicText';

export class RelicEntry {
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
    this.el.classList.toggle('hidden', !this.hub.gate.open('relics'));
  }

  private says(): BannerOpts {
    const { hub } = this, relics = hub.registry.get('relics'), id = relics.worn();
    return {
      key: 'relics',
      icon: id ? relicIcon(id) : 'in_relics',
      title: M('ui.sys.relics'),
      sub: id ? relicName(id) : M('relics.none'),
      ...(id ? { right: M('ui.lv', { n: relics.level(id) }) } : {}),
      dot: hub.dots('relics') > 0,
    };
  }
}
