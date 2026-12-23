// The mounts (META-PLAN.md 5.7): eggs hatch in the nests, two mounts of a grade are made into one of
// the next on a grid of twenty, and three ride along with every troop, the main one in full and two
// helpers for a part. The rules are Stable.ts (grid and posts) and Nests.ts (eggs and hours), what a
// mount is worth bonus.ts, the numbers core/economy/mounts.ts; this is what the game may call.
//
//  - Eggs come from the first ones, an expedition's third match won (once a day, as the expedition
//    is) and the season pass; they are a good like any other (`meta.eggs`), and nothing of it is
//    given to a player who has no mounts yet.
//  - Merging is free and cannot be undone; nothing here takes a mount away.
//  - An egg whose grid is full waits in its nest, hatched, for as long as it takes.

import type { Save } from '../../save';
import { META_ADS, type MetaAd } from '../core/economy/ads';
import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { Moment } from '../core/metaClock';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import { bonusOf } from './bonus';
import { FIRST_KEY, HOUR_MS, Nests, type Nest } from './Nests';
import { Stable, type Drop, type Mount } from './Stable';

/** The ad that takes hours off a nest. Not among core/economy/ads.ts's until that has it: then it is
 *  never offered (docs/meta/mounts.md). */
const RUSH = 'hatch_rush' as string as MetaAd;

export interface Hatched {
  mount: Mount;
  /** Its place on the grid. */
  place: number;
}

export class MountsSystem implements MetaSystem {
  readonly id = 'mounts';

  constructor(readonly hub: MetaHub) {}

  start(): void {
    const { bus } = this.hub;
    for (const at of ['open', 'match', 'level'] as const) bus.on(at, () => this.begin());
    bus.on('expedStep', ({ step, won }) => {
      if (won && step === E.expedAt && this.open) this.hub.wallet.grant({ k: 'egg', n: E.expedEggs }, 'egg_drop');
    });
  }

  /** The first eggs, once, as soon as there is somewhere to hatch them. */
  begin(): void {
    const { hub } = this;
    if (!this.open || hub.save.meta.seen[FIRST_KEY]) return;
    hub.wallet.grant({ k: 'egg', n: E.first }, 'egg_drop', () => void (hub.save.meta.seen[FIRST_KEY] = 1));
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    const stable = this.stable(save);
    stable.team().forEach((place, post) => {
      const m = stable.at(place);
      if (!m) return;
      const b = bonusOf(m, post);
      draft.all(b.hp / 10, b.atk / 10);
      for (const s of ['income', 'tower', 'guard', 'raze', 'castle'] as const) draft.more(s, b[s] / 10);
    });
  }

  dots(save: Save, now: Moment): number {
    return this.waiting(save, now.ms) + (this.stable(save).pair() ? 1 : 0);
  }

  /** What there is to do at the nests: eggs to lay in, and hatched ones the grid has room for. */
  waiting(save: Save = this.hub.save, now: number = this.hub.clock.now()): number {
    const nests = new Nests(save.meta), ready = nests.list(now).filter((n) => n.ready).length;
    return Math.min(save.meta.eggs, nests.empty(now).length) + (this.stable(save).room >= 0 ? ready : 0);
  }

  stable(save: Save = this.hub.save): Stable {
    return new Stable(save.meta.mounts);
  }

  nests(now: number = this.hub.clock.now()): Nest[] {
    return new Nests(this.hub.save.meta).list(now);
  }

  // ---------------- the grid ----------------

  /** Brings the mount at `from` onto `to`: made into one, moved, or changed with who is there. */
  bring(from: number, to: number): Drop {
    if (!this.open) return 'none';
    const { hub } = this, stable = this.stable(), what = stable.bring(from, to);
    if (what === 'none' || what === 'top') return what;
    hub.persist();
    if (what === 'merged') {
      const { id, grade } = stable.at(to)!;
      hub.track('mount_merge', { id, grade, rides: stable.team().includes(to) });
      hub.bus.emit('mountMerged', { id, grade });
    }
    return what;
  }

  /** Has the one at `place` ride at `post`. */
  ride(place: number, post: number): boolean {
    if (!this.open || !this.stable().ride(place, post)) return false;
    this.hub.persist();
    return true;
  }

  rideBest(): boolean {
    const stable = this.stable();
    if (!this.open || stable.atBest) return false;
    stable.wear(stable.best());
    this.hub.persist();
    return true;
  }

  // ---------------- the nests ----------------

  /** Lays an egg from the purse into nest `i`. */
  lay(i: number): boolean {
    const { hub } = this, now = hub.clock.now();
    if (!this.open || !this.nests(now).some((n) => n.i === i && n.egg < 0 && !n.opensAt)) return false;
    return hub.wallet.spend({ k: 'egg', n: 1 }, 'nest', () => new Nests(hub.save.meta).lay(i, now));
  }

  /** Takes what hatched in nest `i`; null: it is not time, or the grid is full. */
  hatch(i: number): Hatched | null {
    const { hub } = this, now = hub.clock.now(), nests = new Nests(hub.save.meta);
    if (!this.open || !nests.at(i, now).ready || this.stable().room < 0) return null;
    const mount = nests.inside(i, now), place = this.stable().add(mount);
    nests.clear(i);
    hub.persist();
    hub.track('mount_hatch', { ...mount });
    hub.bus.emit('hatched', { id: mount.id });
    return { mount, place };
  }

  /** The gems that end nest `i`'s wait now; 0: there is none. */
  price(i: number): number {
    return Nests.price(this.nests().find((n) => n.i === i)?.left ?? 0);
  }

  /** Ends the wait for gems. */
  pay(i: number): boolean {
    const { hub } = this, n = this.price(i), left = this.nests()[i]?.left ?? 0;
    if (!this.open || !n) return false;
    return hub.wallet.spend({ k: 'gems', n }, 'mount_hatch', () => new Nests(hub.save.meta).hasten(i, left));
  }

  /** How the ad for nest `i` can be had: null where none can play or nothing waits. */
  offer(i: number, ads: MetaDeps['ads']): 'free' | 'ad' | null {
    return this.open && RUSH in META_ADS && this.nests()[i]?.left ? ads.offer(RUSH) : null;
  }

  /** The ads still to be had today. */
  get rushes(): number {
    return RUSH in META_ADS ? this.hub.quota.left(RUSH) : 0;
  }

  /** The ad, then the hours off. `done` may never come (Ads.watch). */
  rush(i: number, ads: MetaDeps['ads'], done: () => void): void {
    if (!this.offer(i, ads)) return done();
    ads.watch(RUSH, (earned) => {
      if (earned) {
        new Nests(this.hub.save.meta).hasten(i, E.adHours * HOUR_MS);
        this.hub.persist();
      }
      done();
    });
  }

  private get open(): boolean {
    return this.hub.gate.open('mounts');
  }
}
