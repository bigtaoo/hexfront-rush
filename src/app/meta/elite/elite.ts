// The elite stages (META-PLAN.md 6, phase 4). Empty for now: it is registered, says
// nothing and adds nothing. The `elite` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class EliteSystem implements MetaSystem {
  readonly id = 'elite';

  constructor(readonly hub: MetaHub) {}
}
