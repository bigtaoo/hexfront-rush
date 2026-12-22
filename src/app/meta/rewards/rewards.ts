// What a match pays, and the reward cards after it (META-PLAN.md 7.1, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `rewards` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class RewardsSystem implements MetaSystem {
  readonly id = 'rewards';

  constructor(readonly hub: MetaHub) {}
}
