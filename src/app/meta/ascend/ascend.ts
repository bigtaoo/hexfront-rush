// Breakthroughs and the class bonuses (META-PLAN.md 5.5, phase 4). Empty for now: it is registered, says
// nothing and adds nothing. The `ascend` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class AscendSystem implements MetaSystem {
  readonly id = 'ascend';

  constructor(readonly hub: MetaHub) {}
}
