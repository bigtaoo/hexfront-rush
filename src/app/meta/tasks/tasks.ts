// Daily and weekly tasks, check-in, the achievements' rewards (META-PLAN.md 6.3, phase 2). Empty for now: it is registered, says
// nothing and adds nothing. The `tasks` session fills it in (docs/meta/core.md, "From empty to wired").

import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';

export class TasksSystem implements MetaSystem {
  readonly id = 'tasks';

  constructor(readonly hub: MetaHub) {}
}
