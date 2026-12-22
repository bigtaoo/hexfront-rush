// The arena: rivals, tiers, seasons (META-PLAN.md 6.1, phase 2). Empty for now: it is registered, says
// nothing and adds nothing. The `arena` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class ArenaSystem implements MetaSystem {
  readonly id = 'arena';

  constructor(readonly hub: MetaHub) {}
}
