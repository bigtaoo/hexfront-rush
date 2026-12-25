// The elite stages (META-PLAN.md 6, docs/meta/elite.md): the campaign's 42 a third time, against a
// rival with a loadout. This is their system: who a stage is played against, what a won one pays and
// what waits. The screens are the campaign's own (campaignUi.ts) with what EliteScreens.ts adds.

import { GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER, eliteOpen, eliteStage } from '../../campaign';
import { T } from '../../../shared/i18n';
import type { Save } from '../../save';
import type { Moment } from '../core/metaClock';
import type { MatchDone } from '../core/metaBus';
import type { MetaHub } from '../core/metaHub';
import type { MetaRival } from '../core/metaRival';
import type { MetaSystem } from '../core/metaSystem';
import { ElitePay, eliteDaily } from './ElitePay';
import { EliteScreens } from './EliteScreens';
import { elitePower, eliteSide } from './eliteRival';

export class EliteSystem implements MetaSystem {
  readonly id = 'elite';
  readonly screens: EliteScreens;

  constructor(readonly hub: MetaHub) {
    this.screens = new EliteScreens(hub);
  }

  start(): void {
    this.hub.bus.on('match', (e) => this.pay(e));
  }

  /** The stage's rival, the same each time, for MatchLaunch.meta. */
  rival(id: number): MetaRival {
    const power = elitePower(id);
    return { name: T(`rv_n${eliteStage(id).rival.style ?? 0}`), frame: 0, commander: 0, power, tier: -1, ...eliteSide(id) };
  }

  /** The stage to be won next: the first open one not won yet; with none, the last one open. */
  next(save: Save = this.hub.save): number {
    let last = 0;
    for (let id = 0; id < STAGE_COUNT; id++) {
      if (!eliteOpen(save.hard, id)) continue;
      if (!((save.meta.elite.goals[id] ?? 0) & GOAL_WIN)) return id;
      last = id;
    }
    return last;
  }

  /** The chapter the map opens on. */
  chapter(save: Save = this.hub.save): number {
    return Math.floor(this.next(save) / STAGES_PER_CHAPTER);
  }

  /** The day's repeat waits, and a stage is to be won that the player is strong enough for: one they
   *  are not would keep the dot lit for weeks. */
  dots(save: Save, now: Moment): number {
    const id = this.next(save);
    const due = eliteOpen(save.hard, id) && !((save.meta.elite.goals[id] ?? 0) & GOAL_WIN) && this.hub.power(save) >= elitePower(id);
    return Number(new ElitePay(save).anyAgain(now.day)) + Number(due);
  }

  /** A won stage: the goals met for the first time, and the day's repeat. What is owed is read from
   *  the notes of what was paid, not from the stars, which the campaign has written already:
   *  so what is won before the elite stages are open is still owed when they are. */
  private pay(e: MatchDone): void {
    if (e.kind.kind !== 'elite' || !e.won) return;
    const { hub } = this, { id } = e.kind;
    if (!hub.gate.open('elite')) return;
    const { day } = hub.clock.moment(), pay = new ElitePay(hub.save);
    const first = !(pay.paid(id) & GOAL_WIN), again = pay.again(id, day), owed = pay.goals(id, e.goals);
    if (owed.rewards.length) hub.wallet.grant(owed.rewards, 'elite', owed.mark);
    if (again) hub.wallet.grant(eliteDaily(id), 'elite_daily', () => pay.markDay(day));
    hub.bus.emit('eliteClear', { id, goals: e.goals, first });
  }
}
