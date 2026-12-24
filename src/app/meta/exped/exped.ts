// The daily expedition (META-PLAN.md 6.2, D435-D439, D554-D557): once a UTC day, five fights in a row, each rival
// stronger than the last, the castle going into the next one with the hp the last one left it. A fight
// won pays and lays out three cards, one of which is turned: a buff for the rest of the run. The first
// fight lost ends the day's run.
//
// A fight is written down before it begins (IN_FIGHT): one that never came to its results, left by the
// menu or with the page itself, is found lost the next time anyone looks, so a reload never plays a
// fight again. The result belongs to the run the fight was begun in, whatever day it is by then.

import type { MatchKind } from '../../campaignUi';
import { commanderLevel } from '../core/economy/commander';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import type { MetaSide } from '../core/loadoutDraft';
import type { MatchDone } from '../core/metaBus';
import type { Moment } from '../core/metaClock';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaHub } from '../core/metaHub';
import type { MetaRival } from '../core/metaRival';
import type { MetaSystem } from '../core/metaSystem';
import { Power } from '../core/power';
import type { Reward } from '../core/reward';
import { RivalLoadout, RIVAL_STYLES } from '../core/rivalLoadout';
import { seedOf } from '../core/seed';
import { tierOf } from '../core/tierTable';
import type { Save } from '../../save';
import { BUFFS, buffed, buffHand } from './buffs';
import { ExpedShop } from './ExpedShop';
import { foeBase } from './foeBase';

export const STEPS = E.steps.length;
/** save.meta.seen: a fight that has begun and has no result yet, its number in the run from 1; not
 *  there: none. */
export const IN_FIGHT = 'exped.fight';
const FULL = 100;

/** Today's run as it stands; one not begun yet reads as the one that would begin. */
export interface ExpedRun {
  /** The run's own number, from 1: what its rivals and its cards are drawn from. */
  n: number;
  /** Fights won, 0 to STEPS. */
  step: number;
  over: boolean;
  /** Percent of its hp the castle has. */
  castle: number;
  /** Buffs taken (BUFFS indices). */
  buffs: readonly number[];
}

export class ExpedSystem implements MetaSystem {
  readonly id = 'exped';
  readonly shop: ExpedShop;
  /** The match this page is playing, or played last: only its result counts, and once. */
  private live: MatchKind | null = null;

  constructor(readonly hub: MetaHub) {
    this.shop = new ExpedShop(hub);
  }

  start(): void {
    const { bus } = this.hub;
    bus.on('match', (e) => this.match(e));
    // the page came up; a save that arrives late replaces one no fight of this page's is in
    bus.on('open', () => {
      if (!this.live) this.abandon();
    });
  }

  /** Today's run has something to do: a fight, or a card first. None with a fight on the board. */
  dots(save: Save, now: Moment): number {
    return !save.meta.seen[IN_FIGHT] && this.todo(this.run(save, now.day)) ? 1 : 0;
  }

  run(save: Save = this.hub.save, day: number = this.hub.clock.dayKey): ExpedRun {
    const { exped } = save.meta;
    return exped.day === day ? exped : { n: exped.n + 1, step: 0, over: false, castle: FULL, buffs: [] };
  }

  /** The three cards (BUFFS indices) of the last fight won, none of them turned yet; null: nothing
   *  to turn. After the last fight there is none: it would be for nothing. */
  hand(run: ExpedRun = this.run()): number[] | null {
    if (run.over || run.step >= STEPS || run.buffs.length >= run.step) return null;
    return buffHand(this.hub.save.meta.salt, run.n, run.step, run.castle);
  }

  /** Turns card `i`: the buff it is, or null with nothing to turn. The repair works at once. */
  pick(i: number): number | null {
    const got = this.hand()?.[i];
    if (got === undefined) return null;
    this.hub.wallet.grant([], 'exped', () => {
      const { exped } = this.hub.save.meta;
      exped.buffs.push(got);
      if (BUFFS[got] === 'heal') exped.castle = Math.min(FULL, exped.castle + E.buffs.heal);
    });
    return got;
  }

  /** The player's side for the next fight: their build, the castle as it is, the buffs. The castle's
   *  percent is written whatever it comes to: 100 can be what is left of a larger one (D554). */
  side(run: ExpedRun = this.run()): MetaSide {
    const mine = this.hub.loadout.compile(this.hub.save, 'exped');
    const castle = Math.max(E.castleMin, Math.round(((mine.castle ?? FULL) * run.castle) / FULL));
    return buffed({ ...mine, castle }, run.buffs);
  }

  /** How the rival of fight `step` (from 0) plays, an ai.ts AI_STYLES index: the five of a run are
   *  five different ones, begun at another place each run. */
  style(step: number, run: ExpedRun = this.run()): number {
    return (seedOf(this.hub.save.meta.salt, 'exped.style', run.n) + step) % RIVAL_STYLES;
  }

  /** The rival of fight `step` (from 0). `name`: what it is called, in the player's language. */
  foe(step: number, name = '', run: ExpedRun = this.run()): MetaRival {
    const { hub } = this, { meta } = hub.save;
    const side = RivalLoadout.forPower(this.foePower(step), this.style(step, run), seedOf(meta.salt, 'exped.rival', run.n * 10 + step));
    return { ...side, name, frame: 0, commander: Math.max(1, commanderLevel(meta.xp) + step - 1), power: Power.of(side), tier: -1 };
  }

  /** What fight `step` pays. */
  reward(step: number): readonly Reward[] {
    return E.steps[step] ?? [];
  }

  /** Goes into the next fight; false when there is none to go into. */
  fight(launch: Pick<MetaDeps['launch'], 'meta'>, name: (style: number) => string): boolean {
    // one reading for all of it: a day that ends in between would take the run away (D629)
    const { hub } = this, day = hub.clock.dayKey, run = this.run(hub.save, day);
    if (!hub.gate.open('exped') || hub.save.meta.seen[IN_FIGHT] || !this.todo(run) || this.hand(run)) return false;
    const { step, n } = run, foe = this.foe(step, name(this.style(step, run)), run), mine = this.side(run);
    const fresh = hub.save.meta.exped.day !== day;
    const m = (this.live = { kind: 'exped', step } as const);
    hub.wallet.grant([], 'exped', () => {
      const { meta } = hub.save;
      if (fresh) Object.assign(meta.exped, { day, n, step: 0, over: false, castle: FULL, buffs: [] });
      meta.seen[IN_FIGHT] = step + 1;
    });
    if (fresh) hub.bus.emit('expedStart', { n });
    launch.meta(m, foe, mine);
    return true;
  }

  /** A fight begun that has no result, asked where none can be on the board: it is lost. */
  abandon(): void {
    this.live = null;
    if (this.hub.save.meta.seen[IN_FIGHT]) this.lose();
  }

  /** The fight ended by a fault of the game's, not of the player's: it can be fought again. */
  void(): void {
    this.live = null;
    const { hub } = this;
    if (hub.save.meta.seen[IN_FIGHT]) hub.wallet.grant([], 'exped', () => void delete hub.save.meta.seen[IN_FIGHT]);
  }

  private todo(run: ExpedRun): boolean {
    return !run.over && run.step < STEPS;
  }

  /** `castle`: percent of its hp the player's castle ended the match with (core/matchTally.ts). */
  private match(e: MatchDone & { castle?: number }): void {
    // any other match's result says that the fight begun before it was left
    if (e.kind !== this.live) return this.abandon();
    this.live = null;
    const { hub } = this, { meta } = hub.save, at = meta.seen[IN_FIGHT];
    if (!at) return;
    if (!e.won) return this.lose();
    const { exped } = meta;
    hub.wallet.grant(this.reward(at - 1), 'exped', () => {
      exped.step = at;
      exped.castle = Math.max(E.castleMin, Math.min(FULL, Math.round((exped.castle * (e.castle ?? FULL)) / FULL)));
      delete meta.seen[IN_FIGHT];
    });
    this.tell(at, true);
    if (at === STEPS) hub.bus.emit('expedClear', { n: exped.n });
  }

  private lose(): void {
    const { hub } = this, at = hub.save.meta.seen[IN_FIGHT]!;
    hub.wallet.grant([], 'exped', () => {
      const { meta } = hub.save;
      meta.exped.over = true;
      delete meta.seen[IN_FIGHT];
    });
    this.tell(at, false);
  }

  /** `step`: which of the five it was, from 1. */
  private tell(step: number, won: boolean): void {
    this.hub.track('exped_step', { step, won });
    this.hub.bus.emit('expedStep', { step, won });
  }

  /** The rivals go by the player's small tier or by most of the player's own power, whichever is more
   *  (D555): by the tier alone, one who never climbs would have it easy for ever. The power is the
   *  build's: a hurt castle or a buff is this run's, and changes nothing about whom it meets. */
  private foePower(step: number): number {
    const { hub } = this, rank = hub.gate.open('arena') ? hub.save.meta.arena.rank : 0;
    const base = foeBase(tierOf(rank).base, Power.of(hub.loadout.compile(hub.save, 'exped')));
    return Math.round((base * (E.rivals[step] ?? E.rivals[0])) / 100);
  }
}
