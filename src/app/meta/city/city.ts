// The city's four buildings (META-PLAN.md 5.2, phase 1). Empty for now: it is registered, says
// nothing and adds nothing. The `city` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class CitySystem implements MetaSystem {
  readonly id = 'city';

  constructor(readonly hub: MetaHub) {}
}
