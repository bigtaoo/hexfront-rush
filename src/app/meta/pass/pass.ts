// The season pass (META-PLAN.md 9, phase 3). Empty for now: it is registered, says
// nothing and adds nothing. The `pass` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class PassSystem implements MetaSystem {
  readonly id = 'pass';

  constructor(readonly hub: MetaHub) {}
}
