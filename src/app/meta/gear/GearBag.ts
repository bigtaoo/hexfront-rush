// The pieces the player has and the six they wear: putting on, taking off, the best for a slot, locks.
//
// What was forged belongs to the slot, not to the piece: whichever is put on takes over the highest level
// among the pieces of its slot, and hands that one its own. So a better find never costs the player what
// they put into the old piece, and there is nothing to work out before putting it on.

import type { Save } from '../../save';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import { GEAR_MAX, type GearItem } from '../core/metaState';
import { gearGrade, gearSlot } from '../core/reward';
import { forgeLevel, isGear, pieceWorth } from './pieces';

/** Worth so much more (in thousandths of power) and a piece is called better: less is a matter of taste. */
const BETTER = 1;
/** So many places left, and the gear's page says that the bag is filling up. */
const NEAR = 20;
/** Fewer than so many, and it is said where the player is not looking at the bag, too. */
const LOW = 10;

type GearState = Save['meta']['gear'];

/** Puts a piece on in `gear`, the player's or a copy made to see what it would come to. */
export function dress(gear: GearState, uid: number): void {
  const it = gear.items.find((i) => i.uid === uid);
  if (!it) return;
  const slot = gearSlot(it.id);
  const top = gear.items.reduce((a, b) => (isGear(b) && gearSlot(b.id) === slot && b.lv > a.lv ? b : a), it);
  [it.lv, top.lv] = [top.lv, it.lv];
  gear.worn[slot] = uid;
}

export class GearBag {
  private readonly heard = new Set<() => void>();

  constructor(private readonly hub: MetaHub) {}

  items(save: Save = this.hub.save): GearItem[] {
    return save.meta.gear.items.filter(isGear);
  }

  find(uid: number, save: Save = this.hub.save): GearItem | null {
    return this.items(save).find((it) => it.uid === uid) ?? null;
  }

  /** What is worn in `slot`; null: nothing, or a number that stands for nothing that fits there. */
  worn(slot: number, save: Save = this.hub.save): GearItem | null {
    const uid = save.meta.gear.worn[slot], it = uid ? this.find(uid, save) : null;
    return it && gearSlot(it.id) === slot ? it : null;
  }

  isWorn(it: GearItem, save: Save = this.hub.save): boolean {
    return this.worn(gearSlot(it.id), save)?.uid === it.uid;
  }

  /** Places left: the wallet's own count, by which it gives a piece or its stones. */
  get room(): number {
    return this.hub.wallet.gearRoom();
  }
  get used(): number {
    return GEAR_MAX - this.room;
  }
  get full(): boolean {
    return !this.room;
  }
  get near(): boolean {
    return this.room <= NEAR;
  }
  get low(): boolean {
    return this.room < LOW;
  }

  /** Whether `it` is clearly better than what its slot wears; anything is better than nothing. */
  beats(it: GearItem, save: Save = this.hub.save): boolean {
    const worn = this.worn(gearSlot(it.id), save);
    return !worn || (worn.uid !== it.uid && pieceWorth(it) >= pieceWorth(worn) + BETTER);
  }

  /** The piece to put on for each slot that has a better one than it wears. */
  better(save: Save = this.hub.save): GearItem[] {
    const best: Array<{ it: GearItem; worth: number } | undefined> = new Array(E.slots).fill(undefined);
    for (const it of this.items(save)) {
      const slot = gearSlot(it.id), worth = pieceWorth(it), now = best[slot];
      const more = now ? worth - now.worth || gearGrade(it.id) - gearGrade(now.it.id) || it.uid - now.it.uid : 1;
      if (more > 0) best[slot] = { it, worth };
    }
    return best.flatMap((b) => (b && this.beats(b.it, save) ? [b.it] : []));
  }

  /** Puts a piece on; false for one that is not there or worn already. */
  wear(uid: number): boolean {
    const it = this.find(uid);
    return !!it && !this.isWorn(it) && this.put([it]);
  }

  /** Puts on the best for every slot that has a better one, in one write; how many that were. */
  wearBest(): number {
    const all = this.better();
    return all.length && this.put(all) ? all.length : 0;
  }

  private put(all: readonly GearItem[]): boolean {
    const { hub } = this;
    if (!hub.gate.open('gear')) return false;
    for (const it of all) dress(hub.save.meta.gear, it.uid);
    hub.persist();
    for (const it of all) {
      hub.bus.emit('gearWorn', { slot: gearSlot(it.id), id: it.id });
      hub.track('gear_worn', { id: it.id, lv: it.lv, n: all.length });
    }
    return true;
  }

  /** Takes off what `slot` wears; it stays in the bag with its level. */
  off(slot: number): boolean {
    const { hub } = this;
    if (!this.worn(slot) || !hub.gate.open('gear')) return false;
    hub.save.meta.gear.worn[slot] = 0;
    hub.persist();
    hub.bus.emit('gearWorn', { slot, id: -1 });
    return true;
  }

  /** The level a piece of `slot` would have once put on. */
  levelOf(slot: number, save: Save = this.hub.save): number {
    return this.items(save).reduce((lv, it) => (gearSlot(it.id) === slot ? Math.max(lv, forgeLevel(it)) : lv), 0);
  }

  /** Calls `f` when a piece changed in a way the bus has no word for: locked, or a roll settled. */
  onTouch(f: () => void): () => void {
    this.heard.add(f);
    return () => void this.heard.delete(f);
  }
  touched(): void {
    for (const f of [...this.heard]) f();
  }

  /** Locks a piece, or lets it go: a locked one is never taken apart. */
  lock(uid: number, on: boolean): boolean {
    const it = this.find(uid);
    if (!it || it.lock === on || !this.hub.gate.open('gear')) return false;
    it.lock = on;
    this.hub.persist();
    this.touched();
    return true;
  }
}
