// The home screen: the tabs' own page, the notices, the first-time guides (META-PLAN.md 8, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `home` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class HomeSystem implements MetaSystem {
  readonly id = 'home';

  constructor(readonly hub: MetaHub) {}
}
