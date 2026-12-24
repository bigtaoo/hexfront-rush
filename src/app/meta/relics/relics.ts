// The relics (META-PLAN.md 5.6): five things to find, one of which goes into the match. A level costs
// shards, which a relic found twice comes as, and crowns. The numbers are in core/economy/relics.ts, what they
// come to in effects.ts, the pool they are pulled from in pool.ts.

import type { Save } from '../../save';
import { gainOf, NONE } from '../city/gains';
import { RELICS_ECONOMY as E } from '../core/economy/relics';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost } from '../core/reward';
import { APPLY, isRelic, relicLevel, relicStats } from './effects';

/** The one place there is for a relic, so that which one goes is a choice (D490). The save has room for a second,
 *  kept on purpose and not open. */
const SLOT = 0;
/** save.meta.seen: the first relic has been given. A mark, not a moment: no clock takes it back. */
export const FIRST_KEY = 'relics.first';
const RARITY_MAX = 3;

/** What the next level of a relic asks for. */
export interface RelicStep {
  shards: number;
  crowns: number;
}

export class RelicsSystem implements MetaSystem {
  readonly id = 'relics';

  constructor(readonly hub: MetaHub) {}

  start(): void {
    for (const at of ['open', 'match', 'level'] as const) this.hub.bus.on(at, () => this.begin());
  }

  /** The first relic, once, as soon as there is a chest for it. A player who had found that one by then
   *  gets the shards it comes as. */
  begin(): void {
    const { hub } = this;
    if (!hub.gate.open(this.id) || hub.save.meta.seen[FIRST_KEY]) return;
    hub.wallet.grant({ k: 'relic', id: E.first, n: 1 }, 'relic_first', () => void (hub.save.meta.seen[FIRST_KEY] = 1));
  }

  /** The level of relic `id` in `save`; 0: not owned, or no such relic. */
  level(id: number, save: Save = this.hub.save): number {
    return isRelic(id) ? relicLevel(save.meta.relics.lv[id] ?? 0) : 0;
  }

  /** The relic that goes into the match; 0: none. */
  worn(save: Save = this.hub.save): number {
    const id = save.meta.relics.worn[SLOT] ?? 0;
    return this.level(id, save) ? id : 0;
  }

  /** The step up from the level `id` has in `save`; null at the top, and for one not owned. */
  next(id: number, save: Save = this.hub.save): RelicStep | null {
    const lv = this.level(id, save), shards = E.up[lv - 1], crowns = E.crowns[lv - 1];
    return lv >= E.lvMax || shards === undefined || crowns === undefined ? null : { shards, crowns };
  }

  /** Whether `save` holds what the next level of `id` asks for. */
  ready(id: number, save: Save = this.hub.save): boolean {
    const step = this.next(id, save);
    return !!step && this.hub.wallet.has(this.price(step), save);
  }

  private price(step: RelicStep): Cost[] {
    return [{ k: 'shard', n: step.shards }, { k: 'crowns', n: step.crowns }];
  }

  /** Whether something waits to be done with `id`: to be taken along while nothing is, or, being the one
   *  that is, to go up a level. All of them eat the same shards, so one the player leaves in the
   *  chest does not ask for them. */
  calls(id: number, save: Save = this.hub.save): boolean {
    const worn = this.worn(save);
    return worn ? id === worn && this.ready(id, save) : this.level(id, save) > 0;
  }

  /** Pays for the next level of `id` and gives it, both in one write; false when it cannot. */
  upgrade(id: number): boolean {
    const { hub } = this, step = this.next(id);
    if (!step || !hub.gate.open(this.id)) return false;
    const lv = this.level(id) + 1;
    if (!hub.wallet.spend(this.price(step), 'relic_up', () => void (hub.save.meta.relics.lv[id] = lv))) return false;
    hub.bus.emit('relicUp', { id, lv });
    hub.track('relic_up', { id, lv });
    return true;
  }

  /** Takes `id` along into the matches; false for one not owned, or taken along already. */
  wear(id: number): boolean {
    const { hub } = this;
    if (!this.level(id) || this.worn() === id || !hub.gate.open(this.id)) return false;
    hub.save.meta.relics.worn[SLOT] = id;
    hub.persist();
    hub.bus.emit('relicWorn', { slot: SLOT, id });
    hub.track('relic_worn', { id, lv: this.level(id) });
    return true;
  }

  /** The number and the level always go along: the engine plays the banner by them, and a rival's build shows
   *  what it carries. The rest is numbers like everybody else's. */
  contribute(save: Save, draft: LoadoutDraft): void {
    const id = this.worn(save), lv = this.level(id, save);
    if (!id) return;
    draft.relic(id, lv);
    for (const { stat, n } of relicStats(id, lv)) {
      if (stat === 'camp') draft.barracks(this.camp(n, save));
      else APPLY[stat](draft, n);
    }
  }

  /** The rarity of the barracks a match starts with when a relic lifts it by `steps`; -1: none. The city is
   *  asked for its own, and not the draft, so it does not matter which of the two comes first: the
   *  draft keeps the better barracks. */
  camp(steps: number, save: Save = this.hub.save): number {
    const { gate, registry } = this.hub;
    const own = gate.open('city', save) ? gainOf('barracks', registry.get('city').level('barracks', save)).step : NONE.barracks;
    return Math.min(RARITY_MAX, own + steps);
  }

  dots(save: Save): number {
    if (!this.worn(save)) return Object.keys(save.meta.relics.lv).some((id) => this.level(Number(id), save)) ? 1 : 0;
    return this.calls(this.worn(save), save) ? 1 : 0;
  }
}
