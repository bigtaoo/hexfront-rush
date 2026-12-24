// The next system a page has to offer and what opens it. The gate (core/metaGate.ts) only says yes or
// no, so this asks it about the same save a level or a stage further on: the number is never written
// down twice.

import { GOAL_WIN, STAGE_COUNT, stageLabel } from '../../campaign';
import type { Save } from '../../save';
import { COMMANDER_MAX, xpAt } from '../core/economy/commander';
import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { M } from '../ui/MetaLang';

export class NextUnlock {
  constructor(private readonly hub: Pick<MetaHub, 'gate' | 'save'>) {}

  /** The one of `ids` to show locked: the first that is not open, or the nearest level where that one
   *  waits for a level. Null once all are open. */
  of(ids: readonly SystemId[]): SystemId | null {
    const { gate } = this.hub, shut = ids.filter((id) => gate.built(id) && !gate.open(id));
    const first = shut[0];
    if (!first || this.level(first) === null) return first ?? null;
    return shut.reduce((a, b) => ((this.level(b) ?? Infinity) < this.level(a)! ? b : a), first);
  }

  /** The commander level that opens it, or null where a level alone does not. */
  level(id: SystemId): number | null {
    for (let lv = 1; lv <= COMMANDER_MAX; lv++) if (this.with(id, { xp: xpAt(lv) })) return lv;
    return null;
  }

  /** The systems that open at just this level. */
  at(lv: number, ids: readonly SystemId[]): SystemId[] {
    return ids.filter((id) => !this.hub.gate.open(id) && this.level(id) === lv);
  }

  /** What opens it, in words. */
  says(id: SystemId): string {
    const n = this.level(id);
    if (n !== null) return M('ui.unlockAt', { n });
    const s = this.stage(id);
    return s === null ? M('home.lockTutorial') : M('home.lockStage', { s: stageLabel(s) });
  }

  /** The first stage whose win opens it. */
  private stage(id: SystemId): number | null {
    const { save } = this.hub;
    if (this.hub.gate.open(id, { ...save, tutorialDone: true })) return null;
    for (let i = 0; i < STAGE_COUNT; i++) if (this.with(id, {}, i + 1)) return i;
    return null;
  }

  private with(id: SystemId, meta: Partial<Save['meta']>, won = 0): boolean {
    const { save, gate } = this.hub;
    const stages = won ? Array<number>(won).fill(GOAL_WIN) : save.stages;
    return gate.open(id, { ...save, ...(won ? { tutorialDone: true } : {}), stages, meta: { ...save.meta, ...meta } });
  }
}
