// Relics (META-PLAN.md 5.6, phase 4). Empty for now: it is registered, says
// nothing and adds nothing. The `relics` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class RelicsSystem implements MetaSystem {
  readonly id = 'relics';

  constructor(readonly hub: MetaHub) {}
}
