// The mine cart that fills while the player is away (META-PLAN.md 6.4, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `idle` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class IdleSystem implements MetaSystem {
  readonly id = 'idle';

  constructor(readonly hub: MetaHub) {}
}
