// The home's entry in the hub. It keeps nothing of its own but what was pointed out (seen, home.*) and
// has no dot: the pages, the guides and the way into the game are HomeScreen.ts, a chunk of its own,
// and HomeLink.ts, the game's end of it (docs/meta/home.md).

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class HomeSystem implements MetaSystem {
  readonly id = 'home';

  constructor(readonly hub: MetaHub) {}
}
