// The way to the skins: a card with what is worn. Not there until the skins are open to the player.

import type { MetaHub } from '../core/metaHub';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { M } from '../ui/MetaLang';
import { dotted } from '../ui/words';
import { skinIcon, skinName } from './skinText';

export class SkinsEntry {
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
    this.el.classList.toggle('hidden', !this.hub.gate.open('skins'));
  }

  private says(): BannerOpts {
    const skins = this.hub.registry.get('skins'), worn = [skins.worn('castle'), skins.worn('flag')].filter((id) => id >= 0);
    return {
      key: 'skins',
      icon: worn.length ? skinIcon(worn[0]!) : 'in_skins',
      title: M('ui.sys.skins'),
      sub: worn.length ? dotted(worn.map(skinName)) : M('skins.none'),
      dot: this.hub.dots('skins') > 0,
    };
  }
}
