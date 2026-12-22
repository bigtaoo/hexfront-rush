// Talents (META-PLAN.md 5.4, phase 4). Empty for now: it is registered, says
// nothing and adds nothing. The `talent` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class TalentSystem implements MetaSystem {
  readonly id = 'talent';

  constructor(readonly hub: MetaHub) {}
}
