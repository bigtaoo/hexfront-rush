// What a match pays, and the reward cards after it (META-PLAN.md 7.1, D400-D404). The numbers are in
// core/economy/rewards.ts, which match pays what in MatchPay.ts, the three cards in FlipHand.ts.
//
// Once only: the core says `match` once a match (matchTally.ts), and what is paid, the matches' count
// and the mark that a card is still owed are one write. A win owes a card until one is given: picked by
// the player, or turned for them when they leave the results without picking, or, if the page was closed
// before either, the next time the game opens (D402).

import { REWARDS_ECONOMY } from '../core/economy/rewards';
import type { MatchDone } from '../core/metaBus';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';
import { FlipHand } from './FlipHand';
import { Haul } from './Haul';
import { MatchPay } from './MatchPay';
import type { TroopLine } from './TroopTally';

/** What the results' strip shows of the rewards given while a match's listeners run. */
const SHOWN: ReadonlySet<string> = new Set(['match', 'first_win', 'campaign', 'exped', 'elite', 'elite_daily', 'gear_drop', 'egg_drop', 'piece_drop']);
/** save.meta.seen: the number of the match whose card is still owed; not there: none is. */
export const OWED = 'rewards.owed';

export class RewardsSystem implements MetaSystem {
  readonly id = 'rewards';
  /** The results' strip: called with a match's haul when every listener has had its turn. */
  onHaul: ((h: Haul) => void) | null = null;
  /** And with what a reward card gave. */
  onFlip: ((items: readonly Reward[], hand: FlipHand) => void) | null = null;
  /** What each troop did in the match whose results are up. */
  board: readonly TroopLine[] = [];
  /** The last win's cards while its results are up; null: nothing to turn. */
  hand: FlipHand | null = null;
  private readonly pay: MatchPay;
  /** What is being gathered: from the first reward or the match itself to the end of this turn of
   *  the event loop, whichever system's listener runs first. */
  private haul: Haul | null = null;

  constructor(readonly hub: MetaHub) {
    this.pay = new MatchPay(hub);
  }

  start(): void {
    const { bus } = this.hub;
    bus.on('grant', ({ items, from }) => {
      if (!SHOWN.has(from)) return;
      const h = this.gather();
      h.add(items);
      if (from === 'gear_drop') h.bag = this.places();
    });
    bus.on('match', (e) => this.match(e));
    bus.on('open', () => this.settleOld());
  }

  /** Which modes have still their first win of the day to give (the adventure page's badge). */
  firstWinOpen(mode: string, day = this.hub.clock.dayKey): boolean {
    const { firstWin } = this.hub.save.meta;
    return firstWin.day !== day || !firstWin.modes[mode];
  }

  /** The player's pick, once a hand: what it gave, or null when there is nothing to pick. */
  pick(i: number): Reward[] | null {
    const { hand } = this;
    if (!hand || hand.picked >= 0 || !hand.cards[i]) return null;
    hand.picked = i;
    const got = this.turn(hand, [hand.cards[i]!]);
    this.hub.bus.emit('cardFlip', { n: 1, paid: 'free' });
    return got;
  }

  /** The other two of `hand`, their ad watched through or free by the month card; once a hand. It is
   *  named, not looked up: an ad may answer after its results are gone, and was still watched. */
  takeRest(hand: FlipHand, free: boolean): Reward[] | null {
    if (hand.picked < 0 || hand.all) return null;
    hand.all = true;
    const got = this.turn(hand, hand.rest);
    this.hub.bus.emit('cardFlip', { n: got.length, paid: free ? 'free' : 'ad' });
    return got;
  }

  /** The results are left: a card nobody picked is turned for the player. */
  settle(): void {
    const { hand } = this;
    this.hand = null;
    if (!hand || hand.picked >= 0) return;
    hand.picked = 0;
    this.turn(hand, [hand.cards[0]!]);
  }

  private match(e: MatchDone): void {
    const { hub, pay } = this;
    this.settle();
    const haul = this.gather();
    haul.over = true;
    if (!pay.pays(e)) return;
    const { dayKey: day } = hub.clock; // once for all of it: the match belongs to one day (D629)
    const n = hub.save.meta.loots, full = pay.full(e), less = (haul.less = pay.less(e));
    const online = e.mode === 'online' && !less && { day, n: this.onlineOn(day) + 1 };
    hub.wallet.grant(pay.items(e, n, less), 'match', () => {
      const { meta } = hub.save;
      meta.loots = n + 1;
      if (online) meta.online = online;
      if (full) meta.seen[OWED] = n + 1;
    });
    if (!full) return;
    haul.hand = this.hand = new FlipHand(hub.save.meta.salt, n + 1);
    if (this.firstWinOpen(e.mode, day)) this.firstWin(e.mode, day);
  }

  /** Online matches paid in full on `day`. */
  private onlineOn(day: number): number {
    const { online } = this.hub.save.meta;
    return online.day === day ? online.n : 0;
  }

  private firstWin(mode: string, day: number): void {
    const { hub } = this;
    hub.wallet.grant(REWARDS_ECONOMY.firstWin, 'first_win', () => {
      const { meta } = hub.save;
      if (meta.firstWin.day !== day) meta.firstWin = { day, modes: {} };
      meta.firstWin.modes[mode] = true;
    });
  }

  /** The free places in the gear bag, once they are few enough to say so (D568). */
  private places(): number | null {
    const { bag } = this.hub.registry.get('gear');
    return bag.full ? 0 : bag.low ? bag.room : null;
  }

  /** Gives cards of `hand`; the card it owed is settled in the same write. */
  private turn(hand: FlipHand, items: readonly Reward[]): Reward[] {
    const got = this.hub.wallet.grant(items, 'flip', () => {
      const { seen } = this.hub.save.meta;
      if (seen[OWED] === hand.n) delete seen[OWED];
    });
    this.onFlip?.(got, hand);
    return got;
  }

  /** A card owed from results that never ended (the page was closed on them). */
  private settleOld(): void {
    const { meta } = this.hub.save, n = meta.seen[OWED];
    if (!n || n === this.hand?.n) return;
    this.turn(new FlipHand(meta.salt, n), [new FlipHand(meta.salt, n).cards[0]!]);
  }

  private gather(): Haul {
    if (this.haul) return this.haul;
    const h = (this.haul = new Haul());
    queueMicrotask(() => {
      this.haul = null;
      h.close(this.hub.save.meta.xp);
      if (h.over && !h.empty) this.onHaul?.(h);
    });
    return h;
  }
}
