// Gear (META-PLAN.md 5.7, phase 5). Empty for now: it is registered, says
// nothing and adds nothing. The `gear` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class GearSystem implements MetaSystem {
  readonly id = 'gear';

  constructor(readonly hub: MetaHub) {}
}
