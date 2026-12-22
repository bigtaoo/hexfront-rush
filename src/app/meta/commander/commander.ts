// The commander: level, the road's rewards, frames, the career panel, the welcome back for old players (META-PLAN.md 4, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `commander` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class CommanderSystem implements MetaSystem {
  readonly id = 'commander';

  constructor(readonly hub: MetaHub) {}
}
