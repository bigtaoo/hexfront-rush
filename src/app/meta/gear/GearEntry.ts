// The way to the gear from the city's page: a card with how many of the six places are filled. Not there
// until the gear is open to the player.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { SystemEntry, type EntrySays } from '../ui/SystemEntry';

export class GearEntry extends SystemEntry {
  constructor(hub: MetaHub, onTap: () => void) {
    super(hub, 'gear', onTap);
  }

  protected override says(): EntrySays {
    const { hub } = this, { bag } = hub.registry.get('gear');
    const n = E.does.filter((_, slot) => bag.worn(slot)).length;
    return {
      icon: 'in_gear', right: `${n}/${E.slots}`,
      sub: bag.full ? M('gear.bagFull') : bag.low ? M('gear.near', { n: bag.room }) : M('gear.entry'),
    };
  }
}
