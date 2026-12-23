// The gear (META-PLAN.md 5.7): six places on the commander, pieces that drop in the arena and on the
// expedition, a level per place that is forged, affixes that can be rolled again. The parts have a file each;
// the numbers are in core/economy/gear.ts, what they come to in pieces.ts and affixes.ts.

import type { Save } from '../../save';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import { GearBag } from './GearBag';
import { GearDrops } from './GearDrops';
import { GearForge } from './GearForge';
import { GearReroll } from './GearReroll';
import { GearSalvage } from './GearSalvage';
import { APPLY, gainsOf } from './pieces';

export class GearSystem implements MetaSystem {
  readonly id = 'gear';
  readonly bag: GearBag;
  readonly forge: GearForge;
  readonly reroll: GearReroll;
  readonly salvage: GearSalvage;
  readonly drops: GearDrops;

  constructor(readonly hub: MetaHub) {
    this.bag = new GearBag(hub);
    this.forge = new GearForge(hub, this.bag);
    this.reroll = new GearReroll(hub, this.bag);
    this.salvage = new GearSalvage(hub, this.bag, this.forge);
    this.drops = new GearDrops(hub);
  }

  start(): void {
    this.drops.start();
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    for (let slot = 0; slot < E.slots; slot++) {
      const it = this.bag.worn(slot, save);
      if (it) for (const g of gainsOf(it)) APPLY[g.stat](draft, g);
    }
  }

  /** The slots with something better to put on, and one for a worn piece that can be forged. */
  dots(save: Save): number {
    return this.bag.better(save).length + (this.forge.any(save) ? 1 : 0);
  }
}
