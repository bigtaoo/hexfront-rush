// Talents (META-PLAN.md 5.4): a commander's level is a point, thirty nodes on three lines take five
// each, and all of them can be taken back at any time for nothing. The save holds the points of each
// node and nothing else: how many there are to spend is read from the level. The numbers and the tree
// are in core/economy/talent.ts, its rules in talentTree.ts.
//
// Taking points back is free, so what pays by the hour or by the match outside of one (the cart, the
// crowns: OUTSIDE) counts a point from the day after it was put in: else the economy line would be
// filled for the minute the cart is emptied and taken out again for every fight. The save notes the
// least each node has held today (talentDay, D628), the morning's points to begin with, and today pays
// by that: points taken out for a fight and put back after it wait for the next day as new ones do. No note of today means that nothing was changed today, so an old save, and the first look at a
// new day, pay by the points as they are, and no timer is needed for a day that ends.

import type { Save } from '../../save';
import { commanderLevel } from '../core/economy/commander';
import { TALENT_ECONOMY as E } from '../core/economy/talent';
import { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Perks } from '../core/perks';
import { Power } from '../core/power';
import { SPOTS, TalentTree } from './talentTree';

/** What a node gives outside the matches (core/perks.ts); all the rest goes into the setup of one. */
const OUTSIDE = new Set<string>(['crowns', 'idle', 'hours']);
const sum = (points: readonly number[]): number => points.reduce((a, b) => a + b, 0);

export class TalentSystem implements MetaSystem {
  readonly id = 'talent';

  constructor(readonly hub: MetaHub) {}

  /** The points the commander's level has brought so far, spent or not. */
  budget(save: Save = this.hub.save): number {
    return (commanderLevel(save.meta.xp) - 1) * E.perLevel;
  }

  /** The points of each node as they count (TalentTree.settle): everything here reads these, so a
   *  damaged save is never stronger than the level it was played to. */
  points(save: Save = this.hub.save): number[] {
    return TalentTree.settle(save.meta.talent, this.budget(save));
  }

  /** The points still to be spent. */
  free(save: Save = this.hub.save): number {
    return this.budget(save) - sum(this.points(save));
  }

  /** How many points node `at` takes now: 0 when it is full or not open, or none are left. */
  room(at: number, save: Save = this.hub.save): number {
    const points = this.points(save);
    if (!SPOTS[at] || TalentTree.missing(points, at) > 0) return 0;
    return Math.min(E.points - points[at]!, this.budget(save) - sum(points));
  }

  /** Whether some points stand where they pay outside the matches: taken back, they are gone until tomorrow. */
  paysOutside(): boolean {
    return SPOTS.some((s) => OUTSIDE.has(s.does) && this.points()[s.at]! > 0);
  }

  /** The points of node `at` that count from tomorrow on; 0 for what goes into a match. */
  late(at: number): number {
    return OUTSIDE.has(SPOTS[at]?.does ?? '') ? Math.max(0, this.points()[at]! - this.standing()[at]!) : 0;
  }

  /** Whether one more point in node `at` would count from tomorrow on only. */
  waits(at: number): boolean {
    return OUTSIDE.has(SPOTS[at]?.does ?? '') && this.points()[at]! >= this.standing()[at]!;
  }

  /** Puts `n` points into node `at`, or as many as it takes; false when it takes none. */
  raise(at: number, n = 1): boolean {
    const { hub } = this, add = Math.min(Math.floor(n), this.room(at));
    if (!(add > 0) || !hub.gate.open(this.id)) return false;
    const points = this.points(), lv = points[at]! + add;
    points[at] = lv;
    this.note(points);
    hub.save.meta.talent = points;
    hub.persist();
    hub.bus.emit('talentUp', { node: at, lv });
    hub.track('talent_up', { node: at, lv, left: this.free() });
    return true;
  }

  /** Takes every point back, for nothing; false when there is none to take. */
  reset(): boolean {
    const { hub } = this, points = sum(this.points());
    if (!points || !hub.gate.open(this.id)) return false;
    const none = hub.save.meta.talent.map(() => 0);
    this.note(none);
    hub.save.meta.talent = none;
    hub.persist();
    hub.bus.emit('talentReset', { points });
    hub.track('talent_reset', { points });
    return true;
  }

  /** The power of `save` with `n` more points in node `at`, whether or not there are any left and the
   *  node is open: what a node is worth can be read before it can be had. */
  powerWith(at: number, n: number, save: Save = this.hub.save): number {
    const draft = new LoadoutDraft();
    this.hub.registry.contribute(save, draft, 'arena');
    TalentTree.give(at, n, draft);
    return Power.of(draft.side());
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    this.points(save).forEach((lv, at) => TalentTree.give(at, lv, draft));
  }

  /** Read off the save alone, which may be another than the player's: nothing is written here. */
  perks(save: Save, perks: Perks): void {
    const standing = this.standing(save);
    this.points(save).forEach((now, at) => {
      const { does, each } = SPOTS[at]!, lv = Math.min(now, standing[at]!);
      if (does === 'crowns' || does === 'idle') perks[does] += lv * each;
      else if (does === 'hours') perks.idleHours += lv * each;
    });
  }

  /** The least each node has held on the save's day. */
  private standing(save: Save = this.hub.save): readonly number[] {
    const { talentDay, clock } = save.meta;
    return talentDay.day >= 0 && talentDay.day === clock.day ? talentDay.at : this.points(save);
  }

  /** Before the points become `next`: brings today's note down to them where they are fewer. */
  private note(next: readonly number[]): void {
    const { day } = this.hub.clock.moment();
    this.hub.save.meta.talentDay = { day, at: this.standing().map((lv, at) => Math.min(lv, next[at]!)) };
  }

  /** The points waiting to be spent; none once every one is. */
  dots(save: Save): number {
    return this.free(save);
  }
}
