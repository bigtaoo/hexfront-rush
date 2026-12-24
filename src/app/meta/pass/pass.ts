// The season pass (META-PLAN.md 9): levels out of the activity the tasks give, three tracks of
// rewards, the turn of the season, and the two funds. The numbers are in core/economy/pass.ts and
// shop.ts, what a save says about its pass in PassBook.ts.

import type { Save } from '../../save';
import { addUp } from '../commander/addUp';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';
import type { PanelId } from '../ui/panelList';
import { FUND_IDS, Funds } from './Funds';
import { LastSeason, type Ended } from './LastSeason';
import { FREE, KING, PassBook, TRACKS, type Step, type Track } from './PassBook';
import { PassDeal } from './PassDeal';

export class PassSystem implements MetaSystem {
  readonly id = 'pass';
  readonly funds: Funds;
  readonly deal: PassDeal;
  /** The level before the supreme pass jumped, until the purchase is said. */
  private from: number | null = null;

  constructor(readonly hub: MetaHub) {
    this.funds = new Funds(hub);
    this.deal = new PassDeal(hub, () => this.look(), (tier) => this.unlock(tier));
  }

  start(): void {
    const { bus } = this.hub;
    this.deal.start();
    this.funds.start();
    bus.on('open', () => this.look());
    bus.on('day', () => this.look());
    bus.on('activity', (e) => this.gather(e.n));
    bus.on('purchase', () => {
      const { from } = this;
      this.from = null;
      if (from !== null) this.sayLevels(from);
    });
  }

  book(save: Save = this.hub.save): PassBook {
    const { gate, till } = this.hub;
    return new PassBook(save, gate.built('skins'), gate.open('mounts', save), till.none);
  }

  // ---------------- levels and rewards ----------------
  /** Activity won: the only thing the pass grows by. Past the last level it is not kept, so whoever
   *  buys the supreme pass later still has all ten levels of it ahead. */
  private gather(n: number): void {
    const { hub } = this;
    this.look();
    if (!hub.gate.open(this.id) || !Number.isSafeInteger(n) || n <= 0) return;
    const { pass } = hub.save.meta, book = this.book(), was = book.level;
    const xp = Math.min(pass.xp + n, book.top * P.activity);
    if (xp === pass.xp) return;
    pass.xp = xp;
    hub.persist();
    this.sayLevels(was);
  }

  /** Takes one reward; returns what arrived, empty when it was not there to take. */
  claim(track: Track, lv: number): Reward[] {
    this.look();
    return this.book().state(track, lv) === 'ready' && this.inSpan(track, lv) ? this.take([{ track, lv }]) : [];
  }

  /** Takes everything reached on the tracks held, in one write. */
  claimAll(): Reward[] {
    this.look();
    return this.take(this.book().waits());
  }

  private inSpan(track: Track, lv: number): boolean {
    const [from, to] = PassBook.span(track);
    return Number.isInteger(lv) && lv >= from && lv <= to;
  }

  private take(steps: readonly Step[]): Reward[] {
    const { hub } = this;
    if (!steps.length || !hub.gate.open(this.id)) return [];
    const got = hub.wallet.grant(this.worth(steps), 'pass', () => this.markTaken(steps));
    for (const s of steps) hub.bus.emit('passClaim', s);
    return got;
  }

  private worth(steps: readonly Step[]): Reward[] {
    const book = this.book();
    return addUp(steps.flatMap((s) => book.reward(s.track, s.lv)));
  }

  private markTaken(steps: readonly Step[]): void {
    const { pass } = this.hub.save.meta;
    for (const t of TRACKS) pass[t] = [...new Set([...pass[t], ...steps.filter((s) => s.track === t).map((s) => s.lv)])].sort((a, b) => a - b);
  }

  private sayLevels(was: number): void {
    for (let lv = was + 1; lv <= this.book().level; lv++) this.hub.bus.emit('passUp', { lv });
  }

  /** A pass was paid for: written with what it gives, in the wallet's one write (till.ts). */
  private unlock(tier: number): void {
    const { meta } = this.hub.save, { pass } = meta;
    if (tier === KING && pass.tier < KING) {
      this.from = this.book().level;
      pass.xp = Math.min(pass.xp, P.levels * P.activity) + P.jump * P.activity;
    }
    pass.tier = Math.max(pass.tier, tier);
  }

  // ---------------- the season ----------------
  /** Brings the pass into the present season; everything that reads or changes it asks this first.
   *  A season that ended pays what was reached and not taken, then everything starts at nothing. */
  look(): void {
    // the clock first: one put back replaces parts of the save
    const { hub } = this, season = hub.clock.season, { save } = hub, { pass } = save.meta;
    const last = new LastSeason(save), ended = last.read();
    // a season in the save that lies ahead stays as it is until the clock has caught up (D625)
    if (pass.season >= season) {
      if (ended?.season === season && this.untouched()) this.undo(ended);
      return;
    }
    const first = pass.season < 0, end: Ended = { season: pass.season, tier: pass.tier, xp: pass.xp };
    const steps = this.book().waits(), owed = this.worth(steps);
    // as it will arrive: the note is written in the same save, before the wallet can tell
    const given = owed.map((r) => hub.registry.arrives(save, r));
    // a player who never had the pass has no season behind them to be told of
    const quiet = first || !hub.gate.open(this.id);
    hub.wallet.grant(owed, 'pass', () => {
      if (!first) last.write(end, given);
      if (quiet) last.tell(season);
      Object.assign(pass, { season, xp: 0, tier: FREE, free: [], paid: [], top: [] });
    });
    for (const s of steps) hub.bus.emit('passClaim', s);
  }

  /** The present pass has nothing in it that could be lost. */
  private untouched(): boolean {
    const { xp, tier, free, paid, top } = this.hub.save.meta.pass;
    return !xp && tier === FREE && !free.length && !paid.length && !top.length;
  }

  /** The clock had run ahead into another month and is back in the season that was closed then: the
   *  pass is as it was, with everything it had reached taken (it was paid out at the turn). Only
   *  while nothing was done in the month ahead, which would go under. */
  private undo(e: Ended): void {
    const { save } = this.hub, { pass } = save.meta, last = new LastSeason(save);
    Object.assign(pass, { season: e.season, tier: e.tier, xp: e.xp });
    this.markTaken(this.book().waits());
    last.forget();
    last.tell(e.season);
    this.hub.persist();
  }

  /** The season that ended and what was given at its end, while its page is new; else null. */
  ended(): (Ended & { gifts: Reward[] }) | null {
    const { save } = this.hub, last = new LastSeason(save), e = last.read();
    return e && last.told !== save.meta.pass.season ? { ...e, gifts: last.gifts() } : null;
  }

  /** The season's page was seen: it does not come by itself again. */
  seasonSeen(): void {
    const { save } = this.hub, last = new LastSeason(save);
    if (last.told === save.meta.pass.season) return;
    last.tell(save.meta.pass.season);
    this.hub.persist();
  }

  greets(save: Save, now: Moment): PanelId | null {
    const { season } = save.meta.pass;
    return season === now.season && new LastSeason(save).told !== season ? 'pass.season' : null;
  }

  // ---------------- what waits ----------------
  /** Rewards that can be taken now: the pass's, and the funds'. */
  dots(save: Save, now: Moment): number {
    const own = save.meta.pass.season === now.season ? this.book(save).waits().length : 0;
    return FUND_IDS.reduce((n, id) => n + this.funds.waits(id, save).length, own);
  }
}
