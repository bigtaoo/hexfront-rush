// The city's four buildings (META-PLAN.md 5.2): a level costs building plans and crowns, and is castle
// strength, income, tower damage or troops' hp in every match the player's build goes into. The
// numbers are in core/economy/city.ts, what they come to in gains.ts.

import type { Save } from '../../save';
import { CITY_ECONOMY } from '../core/economy/city';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import { BUILD_LV_MAX, BUILDINGS, type Building } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost } from '../core/reward';
import { gainOf, type Gain } from './gains';

/** What the next level of a building asks for. */
export interface BuildStep {
  plans: number;
  crowns: number;
}

export class CitySystem implements MetaSystem {
  readonly id = 'city';

  constructor(readonly hub: MetaHub) {}

  level(b: Building, save: Save = this.hub.save): number {
    return save.meta.build[BUILDINGS.indexOf(b)]!;
  }

  /** The step up from the level `b` has in `save`; null at the top. */
  next(b: Building, save: Save = this.hub.save): BuildStep | null {
    const lv = this.level(b, save), plans = CITY_ECONOMY.plans[lv - 1], crowns = CITY_ECONOMY.crowns[lv - 1];
    return lv >= BUILD_LV_MAX || plans === undefined || crowns === undefined ? null : { plans, crowns };
  }

  /** Whether `save` holds what the next level of `b` asks for. */
  ready(b: Building, save: Save = this.hub.save): boolean {
    const step = this.next(b, save);
    return !!step && this.hub.wallet.has(this.price(step), save);
  }

  private price(step: BuildStep): Cost[] {
    return [{ k: 'plans', n: step.plans }, { k: 'crowns', n: step.crowns }];
  }

  /** `save` with `b` one level up, for what that would bring; not asked at the top. */
  raised(b: Building, save: Save = this.hub.save): Save {
    return this.hub.trial((meta) => void meta.build[BUILDINGS.indexOf(b)]!++, save);
  }

  /** Pays for the next level of `b` and gives it, both in one write; false when it cannot. */
  upgrade(b: Building): boolean {
    const { hub } = this, step = this.next(b);
    if (!step || !hub.gate.open(this.id)) return false;
    if (!hub.wallet.spend(this.price(step), 'build_up', () => void hub.save.meta.build[BUILDINGS.indexOf(b)]!++)) return false;
    const lv = this.level(b);
    hub.bus.emit('buildUp', { building: b, lv });
    hub.track('build_up', { building: b, lv });
    return true;
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    const [castle, mine, tower, barracks] = BUILDINGS.map((b) => gainOf(b, this.level(b, save))) as [Gain, Gain, Gain, Gain];
    draft.more('castle', castle.level).more('guard', castle.step);
    draft.more('income', mine.level).gold(mine.step);
    draft.more('tower', tower.level).towers(tower.step);
    draft.all(barracks.level, 0).barracks(barracks.step);
  }

  /** The buildings that can go up a level now. */
  dots(save: Save): number {
    return BUILDINGS.filter((b) => this.ready(b, save)).length;
  }
}
