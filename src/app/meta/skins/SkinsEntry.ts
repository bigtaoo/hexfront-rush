// The way to the skins: a card with what is worn. Not there until the skins are open to the player.

import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { SystemEntry, type EntrySays } from '../ui/SystemEntry';
import { dotted } from '../ui/words';
import { skinIcon, skinName } from './skinText';

export class SkinsEntry extends SystemEntry {
  constructor(hub: MetaHub, onTap: () => void) {
    super(hub, 'skins', onTap);
  }

  protected override says(): EntrySays {
    const skins = this.hub.registry.get('skins'), worn = [skins.worn('castle'), skins.worn('flag')].filter((id) => id >= 0);
    return {
      icon: worn.length ? skinIcon(worn[0]!) : 'in_skins',
      sub: worn.length ? dotted(worn.map(skinName)) : M('skins.none'),
    };
  }
}
