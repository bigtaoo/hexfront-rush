// The meta game's tools for the console of a local page (window.HexfrontMeta, with ?meta=N in the
// address: dev.ts). Each writes the save as the game would find it and says what it holds now;
// a panel already open is drawn again by opening it again.
//
//   HexfrontMeta.give('gems', 500)      any reward: ('card', 20, 3), ('relic', 1, 2)
//   HexfrontMeta.set('crowns', 0)       a good to exactly this many
//   HexfrontMeta.days(1)                the clock a day on (hours(3), days(-1): back)
//   HexfrontMeta.unit(3, 10)            troop 3 to level 10; without a number all of them
//   HexfrontMeta.build('mine', 12)
//   HexfrontMeta.commander(20)          the experience that level begins at
//   HexfrontMeta.power()                what it all comes to
//   HexfrontMeta.clear()                the meta part of the save as a new player's

import { COMMANDER_MAX, xpAt } from './economy/commander';
import type { MetaHub } from './metaHub';
import { BUILDINGS, BUILD_LV_MAX, META_STATE, UNIT_LV_MAX, type Building, type MetaState } from './metaState';
import type { Good, RewardKind } from './reward';

const HOUR_MS = 3600000;
const within = (n: number, max: number): number => Math.max(0, Math.min(max, Math.floor(n) || 0));

export class MetaDev {
  constructor(private readonly hub: MetaHub) {}

  attach(): void {
    (globalThis as { HexfrontMeta?: MetaDev }).HexfrontMeta = this;
  }

  give(k: RewardKind, n: number, id?: number): unknown {
    return this.hub.wallet.grant({ k, n, ...(id === undefined ? {} : { id }) }, 'dev');
  }

  /** To exactly `n`, by a grant or a spend of the difference, as every change of goods is. */
  set(k: Good, n: number, id?: number): number {
    const { wallet } = this.hub, at = id === undefined ? {} : { id };
    const more = within(n, 1e9) - wallet.count(k, id);
    if (more > 0) wallet.grant({ k, n: more, ...at }, 'dev');
    if (more < 0) wallet.spend({ k, n: -more, ...at }, 'dev');
    return wallet.count(k, id);
  }

  /** The clock moves for this page only: after a reload it is the device's again, and the save
   *  meets it as it meets any clock put back (metaClock.ts). */
  hours(n: number): string {
    this.hub.clock.shift(n * HOUR_MS);
    this.hub.look();
    return new Date(this.hub.clock.now()).toISOString();
  }

  days(n: number): string {
    return this.hours(n * 24);
  }

  unit(i: number | null, lv: number): readonly number[] {
    return this.write((m) => (m.unitLv = m.unitLv.map((was, u) => (i === null || i === u ? Math.max(1, within(lv, UNIT_LV_MAX)) : was)))).unitLv;
  }

  build(which: Building, lv: number): readonly number[] {
    return this.write((m) => (m.build[BUILDINGS.indexOf(which)] = Math.max(1, within(lv, BUILD_LV_MAX)))).build;
  }

  commander(lv: number): number {
    return this.write((m) => (m.xp = xpAt(Math.max(1, within(lv, COMMANDER_MAX))))).xp;
  }

  power(): number {
    return this.hub.power();
  }

  save(): MetaState {
    return this.hub.save.meta;
  }

  clear(): MetaState {
    this.hub.save.meta = META_STATE.fresh();
    this.hub.persist();
    this.hub.reopen();
    return this.save();
  }

  private write(change: (m: MetaState) => void): MetaState {
    const m = this.save();
    change(m);
    this.hub.persist();
    return m;
  }
}
