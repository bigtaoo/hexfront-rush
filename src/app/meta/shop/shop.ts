// The shop, the offers, the month card and the funds (META-PLAN.md 9, phase 3). Empty for now: it is registered, says
// nothing and adds nothing. The `shop` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class ShopSystem implements MetaSystem {
  readonly id = 'shop';

  constructor(readonly hub: MetaHub) {}
}
