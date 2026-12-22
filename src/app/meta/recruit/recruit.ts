// Recruiting: cards for the troops (META-PLAN.md 5.3, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `recruit` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class RecruitSystem implements MetaSystem {
  readonly id = 'recruit';

  constructor(readonly hub: MetaHub) {}
}
