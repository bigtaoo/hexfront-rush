// Skins with attributes, and the collections (META-PLAN.md 5.7). Owning is what counts: a skin gives
// its percent whether it is worn or not, and wearing is a matter of looks. One copy is one star. The
// pieces drop from matches won; a set of three gives its percent for good. The numbers are in
// core/economy/skins.ts, what a save comes to by them in skinBook.ts.

import { Prng } from '../../../sim/prng';
import { castles } from '../../../view/castleSkins';
import type { Save } from '../../save';
import { SKINS_ECONOMY as E, type SkinStat } from '../core/economy/skins';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { APPLY, CASTLES, hasPiece, idsOf, isFull, isWhole, kindOf, PIECE_IDS, ROAD, rowOf, setOf, SKIN_IDS, spareOf, sparePiece, sparePieces, starsOf, sumOf, type CastleName, type SkinKind } from './skinBook';

/** save.meta.stats: matches won since the pieces are there, which is what they drop by. */
export const WINS = 'skins.wins';

/** What the next copy of a skin comes from: one that lies there, or gems; null: no star is left, or it
 *  is not for sale (the first copy of one the pass or the arena gives). */
export type NextCopy = { readonly by: 'spare' } | { readonly by: 'gems'; readonly gems: number } | null;

export class SkinsSystem implements MetaSystem {
  readonly id = 'skins';
  private readonly looks = new Set<() => void>();

  constructor(readonly hub: MetaHub) {}

  start(): void {
    const { bus } = this.hub;
    bus.on('open', () => {
      this.hub.gate.keep(); // here for want of a better place: the gate hears no bus
      this.catchUp();
    });
    bus.on('level', () => this.catchUp());
    bus.on('match', (e) => {
      if (e.won) this.count();
    });
    bus.on('grant', ({ items }) => this.sayWhole(items));
  }

  // ---- wearing ----

  /** The skin worn of a kind; -1: the plain castle, or no flag. */
  worn(kind: SkinKind, save: Save = this.hub.save): number {
    const id = save.meta.skins[kind] - 1;
    return idsOf(kind).includes(id) && starsOf(save, id) ? id : -1;
  }

  /** Puts `id` on; false for one not owned, or worn already. */
  wear(id: number): boolean {
    return SKIN_IDS.includes(id) && starsOf(this.hub.save, id) > 0 && this.put(kindOf(id), id);
  }

  /** Back to the plain castle, or to no flag. */
  bare(kind: SkinKind): boolean {
    return this.put(kind, -1);
  }

  /** The castle the player's own side stands on the board with; null: the plain one. */
  castle(): CastleName | null {
    const id = this.hub.gate.open(this.id) ? this.worn('castle') : -1;
    return CASTLES[id] ?? null;
  }

  /** A match of `mode` is set up with the player on side `team` (game.ts): their castle is dressed in
   *  those they play themselves. In a replay and behind the menu both stand in the plain one. */
  board(mode: string, team: number): void {
    castles.dress(mode === 'solo' || mode === 'online' ? this.castle() : null, team);
  }

  /** The picture of the castle worn, fetched ahead of the first match, once the art every match needs
   *  is in (boot.ts). */
  prepare(): void {
    void castles.prepare(this.castle());
  }

  /** Calls `draw` whenever something a panel of the skins shows may have changed; returns the way out. */
  watch(draw: () => void): () => void {
    const { bus } = this.hub;
    const off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('skinUp', draw), bus.on('match', draw)];
    this.looks.add(draw);
    return () => {
      this.looks.delete(draw);
      for (const stop of off.splice(0)) stop();
    };
  }

  private put(kind: SkinKind, id: number): boolean {
    const { hub } = this;
    if (!hub.gate.open(this.id) || this.worn(kind) === id) return false;
    hub.save.meta.skins[kind] = id + 1;
    hub.persist();
    hub.track('skin_worn', { kind, id });
    if (kind === 'castle') this.prepare();
    for (const draw of [...this.looks]) draw();
    return true;
  }

  // ---- stars ----

  /** Where the next star of `id` (the first one too) comes from. */
  next(id: number, save: Save = this.hub.save): NextCopy {
    const stars = starsOf(save, id), { from, again } = rowOf(id);
    if (stars >= E.starMax) return null;
    if (!stars) return from.by === 'gems' ? { by: 'gems', gems: from.gems } : null;
    return spareOf(save, id) ? { by: 'spare' } : { by: 'gems', gems: again };
  }

  /** The first copy of a skin that gems buy: paid and there in one write of the save. */
  buy(id: number): boolean {
    const { hub } = this, next = SKIN_IDS.includes(id) && !starsOf(hub.save, id) ? this.next(id) : null;
    if (next?.by !== 'gems' || !hub.gate.open(this.id)) return false;
    const come = (): void => void (hub.save.meta.skins.stars[id] = 1);
    if (!hub.wallet.spend({ k: 'gems', n: next.gems }, 'skin_trade', come)) return false;
    // what the wallet says of anything it gives
    hub.track('reward_grant', { from: 'skin_trade', skin: 1 });
    hub.bus.emit('grant', { items: [{ k: 'skin', id, n: 1 }], from: 'skin_trade' });
    return true;
  }

  /** One star more for a skin owned: of a spare copy where there is one, else of one bought for it. */
  starUp(id: number): boolean {
    const { hub } = this, { save } = hub, next = SKIN_IDS.includes(id) && starsOf(save, id) ? this.next(id) : null;
    if (!next || !hub.gate.open(this.id)) return false;
    const stars = starsOf(save, id) + 1;
    const up = (): void => {
      const { skins } = hub.save.meta;
      skins.stars[id] = stars;
      if (next.by === 'spare') skins.spare[id] = spareOf(hub.save, id) - 1;
    };
    if (!hub.wallet.spend(next.by === 'gems' ? { k: 'gems', n: next.gems } : [], 'skin_up', up)) return false;
    if (next.by === 'spare') this.paid('skin_up', { skin: 1 });
    hub.bus.emit('skinUp', { id, stars });
    hub.track('skin_up', { id, stars, by: next.by });
    return true;
  }

  /** Copies and pieces are no goods of the wallet's: what is taken of them is told of here, in its words. */
  private paid(to: string, what: { skin: number } | { piece: number }): void {
    this.hub.track('spend', { to, ...what });
  }

  // ---- the pieces ----

  /** Matches won towards the next piece. */
  towards(save: Save = this.hub.save): number {
    return (save.meta.stats[WINS] ?? 0) % E.winsPerPiece;
  }

  /** Whether spare pieces are enough for `id`, one that is missing. */
  canTrade(id: number, save: Save = this.hub.save): boolean {
    return PIECE_IDS.includes(id) && !hasPiece(save, id) && sparePieces(save) >= E.sparesPerPiece;
  }

  /** Spare pieces for one that is missing. The one of each that lies in the cabinet is never taken, so
   *  a set once whole stays so. */
  trade(id: number): boolean {
    if (!this.canTrade(id) || !this.hub.gate.open(this.id)) return false;
    this.hub.wallet.grant({ k: 'piece', id, n: 1 }, 'skin_trade', () => this.takeSpares(E.sparesPerPiece));
    this.paid('skin_trade', { piece: E.sparesPerPiece });
    return true;
  }

  /** What the spares bring once nothing is missing any more; 0: something still is, or there are none. */
  spareCrowns(save: Save = this.hub.save): number {
    return PIECE_IDS.every((id) => hasPiece(save, id)) ? sparePieces(save) * E.spareCrowns : 0;
  }

  sellSpares(): boolean {
    const n = this.spareCrowns(), piece = sparePieces(this.hub.save);
    if (!n || !this.hub.gate.open(this.id)) return false;
    this.hub.wallet.grant({ k: 'crowns', n }, 'skin_trade', () => this.takeSpares(piece));
    this.paid('skin_trade', { piece });
    return true;
  }

  /** `n` spares gone, each from the piece there are most of. */
  private takeSpares(n: number): void {
    const { save } = this.hub, { pieces } = save.meta;
    for (; n > 0; n--) {
      const id = PIECE_IDS.reduce((a, b) => (sparePiece(save, b) > sparePiece(save, a) ? b : a));
      if (sparePiece(save, id)) pieces[id]! -= 1;
    }
  }

  /** A match was won: every so many of them bring a piece, any of the twelve alike. */
  private count(): void {
    const { hub } = this, { stats, salt } = hub.save.meta;
    if (!hub.gate.open(this.id)) return;
    const n = (stats[WINS] ?? 0) + 1, count = (): void => void (hub.save.meta.stats[WINS] = n);
    if (n % E.winsPerPiece === 0) {
      const id = new Prng(seedOf(salt, 'piece', n)).int(PIECE_IDS.length);
      hub.wallet.grant({ k: 'piece', id, n: 1 }, 'piece_drop', count);
    } else {
      count();
      hub.persist();
    }
  }

  /** A set is whole from the piece on that was not there before; said once, for good. */
  private sayWhole(items: readonly Reward[]): void {
    const { save } = this.hub, came = new Map<number, number>();
    for (const { k, id, n } of items) if (k === 'piece' && id !== undefined) came.set(id, (came.get(id) ?? 0) + n);
    const sets = new Set([...came].filter(([id, n]) => save.meta.pieces[id] === n).map(([id]) => setOf(id)));
    for (const id of sets) {
      if (!isWhole(save, id)) continue;
      this.hub.bus.emit('setDone', { id });
      this.hub.track('set_done', { id });
    }
  }

  /** What the arena's road would have given had there been skins when it was taken. */
  private catchUp(): void {
    const { hub } = this, { arena } = hub.save.meta;
    if (!hub.gate.open(this.id)) return;
    const due = ROAD.filter(({ id, rank }) => arena.road >= rank && !starsOf(hub.save, id));
    if (due.length) hub.wallet.grant(due.map(({ id }) => ({ k: 'skin', id, n: 1 })), 'arena_road');
  }

  // ---- what the hub asks ----

  /** Skins and whole sets alike, in every mode the player's build goes into. */
  contribute(save: Save, draft: LoadoutDraft): void {
    for (const [stat, n] of Object.entries(sumOf(save))) APPLY[stat as SkinStat](draft, n);
  }

  /** A copy no star is left for comes as gems. */
  arrives(save: Save, r: Reward): Reward {
    return r.k === 'skin' && r.id !== undefined && SKIN_IDS.includes(r.id) && isFull(save, r.id) ? { k: 'gems', n: E.dupGems * r.n } : r;
  }

  /** Whether a spare copy of `id` waits to be made a star of. */
  calls(id: number, save: Save = this.hub.save): boolean {
    return starsOf(save, id) > 0 && this.next(id, save)?.by === 'spare';
  }

  /** Whether spare pieces wait to be traded for a missing one. */
  callsPieces(save: Save = this.hub.save): boolean {
    return PIECE_IDS.some((id) => this.canTrade(id, save));
  }

  dots(save: Save): number {
    return SKIN_IDS.filter((id) => this.calls(id, save)).length + (this.callsPieces(save) ? 1 : 0);
  }
}
