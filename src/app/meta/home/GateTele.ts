// What has opened to the player (D649): system_unlock {id} with the bus's `unlock`, and commander_up
// {lv}. A gate has no event of its own (metaGate.ts asks the save), so the set of open systems is
// compared each time the home is come to with what it was the last time.
//
// What it was is kept for the page only, not in the save. The page's first look and a save the host
// sends later are where the counting starts: a player for whom all of it was open before is told of
// nothing. What opened in a match after which the page was closed is told of by nobody.

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';

export class GateTele {
  private known: ReadonlySet<SystemId> = new Set();

  constructor(private readonly hub: MetaHub) {}

  /** Once, before the systems start. */
  wire(): void {
    const { bus, gate } = this.hub, start = (): void => void (this.known = new Set(gate.opened()));
    start();
    bus.on('open', start);
    bus.on('level', ({ lv }) => this.hub.track('commander_up', { lv }));
  }

  /** The home is up. */
  look(): void {
    const { hub, known } = this, open = hub.gate.opened();
    this.known = new Set(open);
    for (const id of open) {
      if (known.has(id)) continue;
      hub.track('system_unlock', { id });
      hub.bus.emit('unlock', { id });
    }
  }
}
