// The way to the talents from the city's page: a card with the points waiting, or, once all are spent,
// where they went. Not there until the talents are open to the player.

import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { SystemEntry, type EntrySays } from '../ui/SystemEntry';
import { dotted } from '../ui/words';
import { lineName } from './nodeWords';
import { LINES, TalentTree } from './talentTree';

export class TalentEntry extends SystemEntry {
  constructor(hub: MetaHub, onTap: () => void) {
    super(hub, 'talent', onTap);
  }

  protected override says(): EntrySays {
    const talent = this.hub.registry.get('talent'), free = talent.free(), points = talent.points();
    const spent = LINES.map((_, line) => ({ line, n: TalentTree.spent(points, line) })).filter(({ n }) => n > 0);
    return {
      icon: 'in_talent',
      sub: free > 0 || !spent.length ? M('talent.free') : dotted(spent.map(({ line, n }) => `${lineName(line)} ${n}`)),
      right: free > 0 ? String(free) : '',
    };
  }
}
