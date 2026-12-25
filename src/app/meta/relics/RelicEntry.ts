// The way to the relics from the troops' page: a card with the one that goes along. Not there until the
// relics are open to the player.

import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { SystemEntry, type EntrySays } from '../ui/SystemEntry';
import { relicIcon, relicName } from './relicText';

export class RelicEntry extends SystemEntry {
  constructor(hub: MetaHub, onTap: () => void) {
    super(hub, 'relics', onTap);
  }

  protected override says(): EntrySays {
    const { hub } = this, relics = hub.registry.get('relics'), id = relics.worn();
    return {
      icon: id ? relicIcon(id) : 'in_relics',
      sub: id ? relicName(id) : M('relics.none'),
      ...(id ? { right: M('ui.lv', { n: relics.level(id) }) } : {}),
    };
  }
}
