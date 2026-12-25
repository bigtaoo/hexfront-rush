// The meta game in one hand: Game makes one (g.hub), and a system or a panel gets everything it
// needs from it. Here is only what ties the parts together; each part is its own file.
//
// With the meta game off (META_LEVEL 0) it is made all the same and does nothing: it writes no
// field of the save, sends no event, and every question it is asked has the answer the game had
// before there was a meta game.

import type { Payments } from '../../../platform/payments';
import type { TrackData } from '../../../platform/types';
import type { Save } from '../../save';
import { AdQuota } from './adQuota';
import { commanderLevel } from './economy/commander';
import { Loadout } from './loadout';
import { MatchTally } from './matchTally';
import { MetaBus } from './metaBus';
import { MetaClock } from './metaClock';
import { META_LEVEL, MetaGate } from './metaGate';
import { MetaRegistry, type SystemMakers } from './metaRegistry';
import type { Perks } from './perks';
import { Power } from './power';
import type { MetaState } from './metaState';
import type { SystemId } from './systems';
import { Till } from './till';
import { Wallet } from './wallet';

export interface HubDeps {
  /** The live save, asked for every time. */
  save: () => Save;
  persist: () => void;
  track: (name: string, data: TrackData) => void;
  /** The phase this page runs (the dev server's ?meta=N); META_LEVEL when left out. */
  level?: number;
  payments?: Payments | null;
  /** Whether the save is the player's for certain (Platform.saveSettled). */
  settled?: () => boolean;
  /** Whether a rewarded ad can be played here now (Platform.rewardedReady). */
  adsPlay?: () => boolean;
  /** Whether nothing may begin by itself now: the page is out of sight, or its save may be about to be
   *  replaced (app/otherTab.ts). A new day is said once that is over. */
  waiting?: () => boolean;
  /** Another tab's save, as stored, was given goods that this one lacks: takes it if it may, and says
   *  whether it did (app/otherTab.ts). */
  claim?: () => Promise<boolean>;
  /** The time in ms (tests). */
  source?: () => number;
  /** Stand-ins for systems (tests). */
  makers?: SystemMakers;
}

export class MetaHub {
  readonly bus = new MetaBus();
  readonly gate: MetaGate;
  readonly clock: MetaClock;
  readonly wallet: Wallet;
  readonly quota: AdQuota;
  readonly till: Till;
  readonly registry: MetaRegistry;
  readonly loadout: Loadout;
  readonly tally: MatchTally;
  /** The live save's power, and what was the save then. */
  private might: { save: Save; meta: MetaState; rev: number; writes: number; power: number } | null = null;
  /** The saves asked for here. `rev` alone misses one that is not written: a tab that has been overtaken. */
  private writes = 0;
  /** The last day `day` was said for. */
  private told = -1;

  constructor(private readonly d: HubDeps) {
    const { save, track } = d, persist = (): void => this.persist();
    const { bus } = this;
    this.gate = new MetaGate(save, d.level ?? META_LEVEL);
    this.clock = new MetaClock(save, d.source);
    this.wallet = new Wallet({ save, persist, track, bus, arrives: (r) => this.registry.arrives(this.save, r) });
    this.quota = new AdQuota(save, this.clock, this.gate);
    this.till = new Till({ save, persist, track, bus, gate: this.gate, wallet: this.wallet, payments: d.payments ?? null, settled: d.settled ?? (() => true), claim: d.claim ?? (async () => false) });
    this.registry = new MetaRegistry(this, d.makers);
    this.loadout = new Loadout(this.gate, this.registry);
    this.tally = new MatchTally(this.gate, bus);
  }

  /** The live save: read it afresh each time, never keep a part of it (a cloud save arriving late
   *  and a clock put back both replace parts). */
  get save(): Save {
    return this.d.save();
  }

  persist(): void {
    this.writes++;
    this.d.persist();
  }

  /** One of the meta game's telemetry events (telemetry.ts lists them). */
  track(name: string, data: TrackData): void {
    if (this.gate.on) this.d.track(name, data);
  }

  /** Once a page, with the game made: the systems subscribe, then the page's first look. */
  start(): void {
    if (!this.gate.on) return;
    this.registry.start();
    // paid for after the purchase had been given up on: given now, not at the next start
    this.d.payments?.onLate?.(() => void this.till.restore());
    this.reopen();
  }

  /** The save is a new one: the page's first, or the host's that answered late (Game). */
  reopen(): void {
    if (!this.gate.on) return;
    const { meta } = this.save;
    this.told = meta.clock.day;
    if (!meta.salt) {
      meta.salt = 1 + Math.floor(Math.random() * 1e9);
      this.persist();
    }
    this.bus.emit('open', { day: this.clock.dayKey });
    this.gate.keep(); // after it: the commander's welcome has given an old save its level (D690)
    this.look();
  }

  /** Whether a new day has begun, said once (on opening, and each time the menu comes up); and
   *  whether something paid for still waits, asked until the host has answered once. */
  look(): void {
    if (!this.gate.on) return;
    if (!this.till.restored) void this.till.restore();
    const { day } = this.clock.moment();
    if (day === this.told) return;
    const away = this.told < 0 ? 0 : Math.max(0, day - this.told);
    const fresh = day > this.told;
    if (fresh && this.waiting) return; // asked again as soon as the player is back
    this.told = day;
    if (!fresh) return; // the clock went back
    this.persist();
    this.bus.emit('day', { day, away });
  }

  /** Nothing is to begin by itself now, nor be written for it (MetaDeps.waiting). */
  get waiting(): boolean {
    return this.d.waiting?.() ?? false;
  }

  /** What the systems make better outside the matches (perks.ts). */
  perks(): Perks {
    return this.registry.perks(this.save);
  }

  /** The red dots of a system; 0 while it is not open. */
  dots(id: SystemId): number {
    return this.gate.open(id) ? this.registry.dots(id, this.save, this.clock.moment()) : 0;
  }

  /** Whether this host plays rewarded ads: no task asks for one where it does not. */
  adsPlay(): boolean {
    return this.d.adsPlay?.() ?? false;
  }

  /** No interstitials: bought for good (the rewarded ads, which the player asks for, stay). */
  get adFree(): boolean {
    return this.gate.built('shop') && this.save.meta.pay.noAds;
  }

  /** The player's power: that of the side they bring to the arena, where nothing is added to it. The
   *  live save's is kept until something is written (D680): the bars and the panels all ask for it. So
   *  whoever changes the save writes it before anybody is told. */
  power(save: Save = this.save): number {
    const of = (): number => Power.of(this.loadout.compile(save, 'arena'));
    if (save !== this.save) return of();
    const { might: m, writes } = this, { meta, rev } = save;
    if (m?.save === save && m.meta === meta && m.rev === rev && m.writes === writes) return m.power;
    return (this.might = { save, meta, rev, writes, power: of() }).power;
  }

  /** `save` with `change` made to its meta game, in a copy: what a level or a piece would bring is
   *  read from it (`power(trial)`, `loadout.compile(trial, 'quick')`) before it is paid for. */
  trial(change: (meta: MetaState) => void, save: Save = this.save): Save {
    const meta = JSON.parse(JSON.stringify(save.meta)) as MetaState;
    change(meta);
    return { ...save, meta };
  }

  /** What match_end says of the player's standing; nothing with the meta game off, so the events
   *  are the ones they always were. */
  facts(): TrackData {
    if (!this.gate.on) return {};
    const { meta } = this.save;
    return { commander: commanderLevel(meta.xp), power: this.power(), tier: meta.arena.rank, payer: meta.pay.n > 0 };
  }
}
