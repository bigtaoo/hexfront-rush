// The troops' levels (META-PLAN.md 5.1, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `units` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class UnitsSystem implements MetaSystem {
  readonly id = 'units';

  constructor(readonly hub: MetaHub) {}
}
