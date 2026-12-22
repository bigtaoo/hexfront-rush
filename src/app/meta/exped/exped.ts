// The daily expedition (META-PLAN.md 6.2, phase 2). Empty for now: it is registered, says
// nothing and adds nothing. The `exped` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class ExpedSystem implements MetaSystem {
  readonly id = 'exped';

  constructor(readonly hub: MetaHub) {}
}
