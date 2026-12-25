// The arena (META-PLAN.md 6.1, D420-D434): the climb's books, the tier road, the season, and that a
// match begun is a match counted.
//
// One match, one result. As a match starts, the save notes its number (`arena.on` in `seen`); the
// core's `match` settles it, and so does leaving. A page closed in the middle finds the note at its
// next start and counts the match as lost then. The note is taken off in the same write that counts,
// so nothing is lost twice, and a match lost by reloading costs what any other costs.
//
// A match belongs to the season it began in (D550): it is counted there first, then the season turns,
// and only then is the leaderboard told, so that a new month's board never gets the old one's rating.

import type { Save } from '../../save';
import { ARENA_ECONOMY } from '../core/economy/arena';
import type { MetaHub } from '../core/metaHub';
import type { Moment } from '../core/metaClock';
import type { MetaRival } from '../core/metaRival';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';
import { GiftDraw } from '../core/giftDraw';
import { seedOf } from '../core/seed';
import { addUp } from '../core/addUp';
import { bigOf } from '../core/tierTable';
import type { PanelId } from '../ui/panelList';
import { Ladder, ratingOf, type Climb } from './Ladder';
import type { RatingBoard } from './RatingBoard';
import { RivalMaker } from './RivalMaker';
import { RivalNames } from './RivalNames';

/** save.meta.seen: the number of the match being played, from its start until it is counted. */
export const ON = 'arena.on';
/** save.meta.seen: the season whose end the player was shown. */
export const SHOWN = 'arena.shown';

export class ArenaSystem implements MetaSystem {
  readonly id = 'arena';
  readonly names = new RivalNames();
  /** The results' piece: called once a match played to its end is in the books. */
  onClimb: ((c: Climb) => void) | null = null;
  /** The match whose results are up, for whoever draws them later than onClimb. */
  last: Climb | null = null;
  /** A match counted as lost because it was left; the panel says so once and clears it. */
  left: Climb | null = null;
  /** The leaderboard, where the game gave it the platform's (game.ts); null: there is none. */
  board: RatingBoard | null = null;
  private readonly makes = new RivalMaker(this.names);
  /** The rival made last and what for: it is worked out once a match. */
  private made: { key: string; rival: MetaRival } | null = null;
  /** A match of this visit's is being played: the late save's arrival does not end it. */
  private live = false;

  constructor(readonly hub: MetaHub) {}

  start(): void {
    const { bus } = this.hub;
    bus.on('match', (e) => {
      if (e.mode !== 'arena') return;
      this.last = this.settle(e.won);
      this.onClimb?.(this.last);
      this.after();
    });
    bus.on('open', () => {
      if (!this.live) this.leave();
      this.turn();
    });
    bus.on('day', () => this.turn());
  }

  /** Whom the next match is played against: the same one until a match was counted. All of it but the
   *  name comes out of the save's number again; the name hangs on those met lately too, so the save
   *  keeps it as it was shown (D551). It is another only where it turns out to be the player's own. */
  rival(): MetaRival {
    const { salt, arena: a } = this.hub.save.meta, key = [salt, a.wins + a.losses, a.rank, a.promo].join();
    this.names.notMe(this.board?.playerName);
    if (this.made?.key !== key || !this.names.keeps(this.made.rival.name)) {
      const rival = this.makes.next(salt, a), [of, name] = a.foe;
      this.made = { key, rival: of === key && name && this.names.keeps(name) ? { ...rival, name } : rival };
    }
    const { rival } = this.made;
    if (a.foe[0] !== key || a.foe[1] !== rival.name) {
      a.foe = [key, rival.name];
      this.hub.persist();
    }
    return rival;
  }

  /** A match against `r` starts now, and is lost from here on unless it is won. */
  begin(r: MetaRival): void {
    this.leave();
    this.turn();
    const { arena, seen } = this.hub.save.meta;
    seen[ON] = arena.wins + arena.losses + 1;
    arena.names = [RivalNames.id(r.name), ...arena.names].slice(0, RivalNames.KEPT);
    this.live = true;
    this.hub.persist();
  }

  /** The player is out of the match (the menu, a restart, a page closed): a match begun and not
   *  counted is a loss. Says nothing when there is none, so it can be asked at any time. */
  leave(): void {
    if (!this.hub.save.meta.seen[ON]) {
      this.live = false;
      return;
    }
    this.left = this.settle(false);
    this.after();
  }

  /** The match ended by a fault of the game's, not of the player's: it never was. */
  void(): void {
    this.live = false;
    const { seen } = this.hub.save.meta;
    if (!seen[ON]) return;
    delete seen[ON];
    this.hub.persist();
    this.turn();
  }

  // ---- the tier road ----

  /** The small tier whose reward is taken next; 0: none waits. */
  static waits({ meta: { arena } }: Save): number {
    return arena.road < arena.best ? arena.road + 1 : 0;
  }

  /** What reaching the small tier `rank` gives. */
  road(rank: number): Reward[] {
    return this.there(new GiftDraw(seedOf(this.hub.save.meta.salt, 'arena_road', rank)).out(ARENA_ECONOMY.road(rank)));
  }

  /** Without the skins, which a version before them has nowhere to show; the skins' own system makes up
   *  for the road's on its first day (skins.ts `catchUp`). */
  private there(items: Reward[]): Reward[] {
    return this.hub.gate.built('skins') ? items : items.filter((x) => x.k !== 'skin');
  }

  /** Takes the road's rewards up to `rank`, every one before it with it: they are kept as one count. */
  takeRoad(rank = this.hub.save.meta.arena.best): Reward[] {
    const { arena } = this.hub.save.meta, to = Math.min(rank, arena.best);
    if (to <= arena.road) return [];
    const list: Reward[] = [];
    for (let r = arena.road + 1; r <= to; r++) list.push(...this.road(r));
    return this.hub.wallet.grant(addUp(list), 'arena_road', () => void (this.hub.save.meta.arena.road = to));
  }

  // ---- the season ----

  /** Seasons are there from the version that has the season pass on; until then the climb goes on. */
  get seasons(): boolean {
    return this.hub.gate.built('pass');
  }

  /** What the season that ended still owes, by its highest tier; empty: nothing. */
  owed(): Reward[] {
    const { owed } = this.hub.save.meta.arena;
    return owed < 0 ? [] : this.seasonPay(owed);
  }

  /** Pays it. `unasked`: the player is not there to see it, so the same write notes it for them. */
  takeSeason(unasked = false): Reward[] {
    const items = this.owed(), { arena } = this.hub.save.meta;
    if (!items.length) return [];
    return this.hub.wallet.grant(items, 'season', () => {
      if (unasked) arena.told = arena.owed;
      arena.owed = -1;
    });
  }

  /** The player has been shown what was given unasked. */
  toldSeen(): void {
    const { arena } = this.hub.save.meta;
    if (arena.told < 0) return;
    arena.told = -1;
    this.hub.persist();
  }

  /** The season's end has been shown: it does not come up by itself again. */
  seasonSeen(): void {
    const { seen, arena } = this.hub.save.meta;
    if (seen[SHOWN] === arena.season) return;
    seen[SHOWN] = arena.season;
    this.hub.persist();
  }

  dots(save: Save): number {
    const { arena } = save.meta;
    return Math.max(0, arena.best - arena.road) + (arena.owed >= 0 ? 1 : 0);
  }

  greets({ meta: { arena, seen } }: Save, _now: Moment): PanelId | null {
    return arena.owed >= 0 && seen[SHOWN] !== arena.season ? 'arena.season' : null;
  }

  /** What the leaderboard is told. */
  get rating(): number {
    return ratingOf(this.hub.save.meta.arena);
  }

  /** What a season pays whose highest tier was `rank`. Nothing in it is drawn by lot (economy/arena.ts),
   *  so it can be listed again after it was given. */
  seasonPay(rank: number): Reward[] {
    return this.there(new GiftDraw(seedOf(this.hub.save.meta.salt, 'arena_season', this.hub.save.meta.arena.season)).out(ARENA_ECONOMY.season[bigOf(rank)]!));
  }

  /** Counts the match in one write and tells everybody. */
  private settle(won: boolean): Climb {
    const { hub } = this, { arena, seen } = hub.save.meta;
    this.live = false;
    delete seen[ON];
    const might = { power: hub.power(), foe_power: this.rival().power };
    const c = Ladder.count(arena, won);
    hub.persist();
    const said = { won, rank: c.to.rank, points: c.points, streak: c.streak };
    hub.bus.emit('arena', said);
    if (c.fresh) hub.bus.emit('promoted', { rank: c.to.rank, big: bigOf(c.to.rank) > bigOf(c.from.rank) });
    hub.track('arena_end', { ...said, ...might });
    return c;
  }

  /** After a match is in the books: the season turns if it ended meanwhile, and the leaderboard is told
   *  the rating of the one that is on. After a loss too: a player is on a month's list from their first
   *  match of it. */
  private after(): void {
    this.turn();
    this.board?.submit();
  }

  /** The month went by: the season that ended is written down as owed and the new one begun, once
   *  however many months the player was away. */
  private turn(): void {
    if (!this.seasons || !this.hub.gate.open('arena') || this.live) return;
    const { hub } = this, { arena } = hub.save.meta, now = hub.clock.season;
    if (arena.season >= now) return;
    // the first one: what was climbed before there were seasons counts for it
    if (arena.season < 0) {
      arena.season = now;
      return hub.persist();
    }
    const ended = { season: arena.season, peak: arena.peak };
    // one that was never taken is given now: there is room for one. The arena's page tells of it (D552)
    this.takeSeason(true);
    // who has never played here has no season behind them, and is neither paid nor told of one
    if (arena.peak > 0 || arena.wins + arena.losses > 0) arena.owed = ended.peak;
    arena.season = now;
    Ladder.season(arena);
    hub.persist();
    hub.bus.emit('season', ended);
  }
}
