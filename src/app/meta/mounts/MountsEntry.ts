// The way to the mounts from the city's page: a card with who leads the riding team, or how to get
// the first one, and its dot. Not there until the mounts are open to the player.

import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { SystemEntry, type EntrySays } from '../ui/SystemEntry';
import { mountTitle } from './mountText';

export class MountsEntry extends SystemEntry {
  constructor(hub: MetaHub, onTap: () => void) {
    super(hub, 'mounts', onTap);
  }

  protected override says(): EntrySays {
    const stable = this.hub.registry.get('mounts').stable(), lead = stable.at(stable.team()[0]!);
    return {
      icon: 'in_mounts',
      sub: lead ? mountTitle(lead) : M('mounts.none'),
    };
  }
}
