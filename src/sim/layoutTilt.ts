// The layout's tilt for a side with luck (rules.ts LUCK, D169): after the mirrored layout is laid
// out, the side's own cards on its own half are dealt again a little in its favour. Only ever a
// side's own view of its own half: the other side's cards, the gold-mine count and the middle row
// stay what they were. Its own random stream (12 + team), so a tilt of one side changes no draw of
// the other's, and a side at luck 0 or below is never touched: the layout is the one it always was.
//
//   1. barracks odds: what each barracks trains moves up a rarity at the tilted table's rate
//   2. the opening barracks trains rare troops at least (from LUCK.epicFrom)
//   3. filler bar1 cards turn into towers near home, and into bar2 cards in the middle zone
//   4. the farthest gold mines (LUCK.mineCount) move up to LUCK.mineStep tiles nearer within
//      their own zones, still CARD_LAYOUT.gap apart
//   5. a barracks of epic or better within LUCK.epicDist of the castle (from LUCK.epicFrom)
//   6. the side's own map events move up to LUCK.eventStep tiles nearer within their zones

import { hexDist, MID_ROW, NTILES } from './hex';
import { baseTile, type Tile } from './map';
import { Prng, streamSeed } from './prng';
import { CARD_LAYOUT, EVENT_LAYOUT, LUCK, OF_BAR1, OF_BAR2, OF_MINE, OF_MYST, OF_TOWER, OFFER_LIST, TEAM_BLUE, TEAM_RED } from './rules';

/** One side's tilt, applied in place to that side's cards and rarities and to the shared events. */
export class LayoutTilt {
  private readonly rng: Prng;
  private readonly home: Tile;
  /** Hex distance from the side's own castle, per tile (-1: rock, castle or the other half). */
  private readonly dist = new Int16Array(NTILES).fill(-1);
  private readonly ring: readonly number[];

  /** A barracks odds table (OFFER_LIST.rar) tilted by `luck` tiers: LUCK.rarShift points per tier
   *  moved from each rarity to the next. The printed table when the card has no shift. */
  static tiltedRar(oi: number, luck: number): readonly number[] | undefined {
    const rar = OFFER_LIST[oi].rar, shift = LUCK.rarShift[oi];
    if (!rar || !shift || luck <= 0) return rar;
    const out = rar.slice();
    for (let k = 0; k < shift.length; k++) {
      const m = Math.min(out[k]!, shift[k]! * luck);
      out[k] -= m;
      out[k + 1] += m;
    }
    return out;
  }

  private readonly tiles: readonly Tile[];
  private readonly luck: number;
  private readonly card: Int8Array;
  private readonly rarity: Int8Array;
  private readonly event: Int8Array;

  constructor(tiles: readonly Tile[], seed: number, team: number, luck: number, card: Int8Array, rarity: Int8Array, event: Int8Array) {
    this.tiles = tiles;
    this.luck = luck;
    this.card = card;
    this.rarity = rarity;
    this.event = event;
    this.rng = new Prng(streamSeed(seed, 12 + team));
    this.home = tiles[baseTile(team)];
    const away = tiles[baseTile(team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE)];
    for (const t of tiles) {
      if (t.obst || t.i === this.home.i || t.i === away.i) continue;
      const d = hexDist(t.c, t.r, this.home.c, this.home.r);
      if (d < hexDist(t.c, t.r, away.c, away.r)) this.dist[t.i] = d;
    }
    this.ring = this.home.nb;
  }

  apply(): void {
    if (this.luck <= 0) return;
    this.bumpRarities();
    if (this.luck >= LUCK.epicFrom) this.rareOpening();
    this.convertFillers();
    this.minesNearer(LayoutTilt.at(LUCK.mineStep, this.luck), LayoutTilt.at(LUCK.mineCount, this.luck));
    if (this.luck >= LUCK.epicFrom) this.epicNear();
    this.eventsNearer(LayoutTilt.at(LUCK.eventStep, this.luck));
  }

  /** A per-tier table's entry for `luck`, the last one for any tier past its end. */
  private static at(table: readonly number[], luck: number): number {
    return table[Math.min(luck, table.length - 1)] ?? 0;
  }

  private zone(i: number): number {
    const d = this.dist[i], Z = CARD_LAYOUT.zones;
    let z = 0;
    while (z < Z.length - 1 && d > Z[z]) z++;
    return z;
  }
  private far(a: number, b: number): number {
    const p = this.tiles[a], q = this.tiles[b];
    return hexDist(p.c, p.r, q.c, q.r);
  }
  /** Own-half tiles, nearest the castle first (ties in tile order, so the result is the seed's). */
  private byDistance(): number[] {
    const out: number[] = [];
    for (let i = 0; i < NTILES; i++) if (this.dist[i] >= 0) out.push(i);
    return out.sort((a, b) => this.dist[a] - this.dist[b] || a - b);
  }
  /** A tile whose card may give way to a mine or a better barracks: a plain card, not the opening. */
  private plain(i: number): boolean {
    const c = this.card[i];
    return this.dist[i] >= 0 && !this.ring.includes(i) && (c === OF_TOWER || c === OF_BAR1 || c === OF_MYST);
  }
  private swap(a: number, b: number): void {
    const c = this.card[a], r = this.rarity[a];
    this.card[a] = this.card[b];
    this.rarity[a] = this.rarity[b];
    this.card[b] = c;
    this.rarity[b] = r;
  }

  /** Each barracks moves up one rarity with the chance that turns the printed table into the
   *  tilted one: shift / weight of the rarity it holds. */
  private bumpRarities(): void {
    for (let i = 0; i < NTILES; i++) {
      if (this.dist[i] < 0 || this.rarity[i] < 0) continue;
      const oi = this.card[i], rar = OFFER_LIST[oi].rar, shift = LUCK.rarShift[oi], k = this.rarity[i];
      if (!rar || !shift || k >= shift.length || !shift[k] || !rar[k]) continue;
      if (this.rng.int(rar[k]!) < shift[k]! * this.luck) this.rarity[i] = k + 1;
    }
  }

  private rareOpening(): void {
    for (const i of this.ring) if (this.card[i] === OF_BAR1 && this.rarity[i] < 1) this.rarity[i] = 1;
  }

  /** A filler bar1 (every bar1 off the opening ring is one) turns into a tower near home and a bar2
   *  in the middle zone, at LUCK.fillerShift of its weight per tier. */
  private convertFillers(): void {
    const w = OFFER_LIST[OF_BAR1].w;
    for (let i = 0; i < NTILES; i++) {
      if (this.card[i] !== OF_BAR1 || this.dist[i] < 0 || this.ring.includes(i)) continue;
      const z = this.zone(i);
      if (z > 2 || this.rng.int(w) >= LUCK.fillerShift * this.luck) continue;
      if (z <= 1) {
        this.card[i] = OF_TOWER;
        this.rarity[i] = -1;
      } else {
        this.card[i] = OF_BAR2;
        this.rarity[i] = this.rollTilted(OF_BAR2);
      }
    }
  }
  private rollTilted(oi: number): number {
    const rar = LayoutTilt.tiltedRar(oi, this.luck);
    if (!rar) return 0;
    let r = this.rng.int(100);
    for (let k = 0; k < rar.length - 1; k++) {
      r -= rar[k]!;
      if (r < 0) return k;
    }
    return rar.length - 1;
  }

  private mines(): number[] {
    const out: number[] = [];
    for (let i = 0; i < NTILES; i++) if (this.card[i] === OF_MINE && this.dist[i] >= 0) out.push(i);
    return out;
  }

  /** Whether a mine on `i` keeps CARD_LAYOUT.gap from every other mine but `from`. */
  private mineFits(i: number, from: number, mines: readonly number[]): boolean {
    for (const j of mines) if (j !== from && this.far(i, j) < CARD_LAYOUT.gap) return false;
    return true;
  }

  /** The `count` farthest own-half mines (off the opening ring) each take the nearest free spot of
   *  their own zone at most `step` tiles nearer. */
  private minesNearer(step: number, count: number): void {
    if (step <= 0 || count <= 0) return;
    const order = this.byDistance();
    const mines = this.mines().filter((i) => !this.ring.includes(i)).sort((a, b) => this.dist[b] - this.dist[a] || a - b);
    for (const m of mines.slice(0, count)) {
      const now = this.mines();
      const to = order.find((i) => this.zone(i) === this.zone(m) && this.dist[i] < this.dist[m] && this.dist[i] >= this.dist[m] - step && this.plain(i) && this.mineFits(i, m, now));
      if (to !== undefined) this.swap(m, to);
    }
  }

  /** If no barracks of epic or better stands within LUCK.epicDist, the best barracks there becomes
   *  epic, or failing one, the nearest plain card there becomes an epic bar2. */
  private epicNear(): void {
    const near = this.byDistance().filter((i) => this.dist[i] <= LUCK.epicDist);
    if (near.some((i) => this.rarity[i] >= 2)) return;
    const bar = near.filter((i) => !!OFFER_LIST[this.card[i]].rar?.[2]).sort((a, b) => this.rarity[b] - this.rarity[a] || this.dist[a] - this.dist[b] || a - b)[0];
    if (bar !== undefined) {
      this.rarity[bar] = 2;
      return;
    }
    const to = near.find((i) => this.plain(i));
    if (to === undefined) return;
    this.card[to] = OF_BAR2;
    this.rarity[to] = 2;
  }

  /** The side's own map events (off the middle rows) move to the nearest tile of their zone at most
   *  `step` tiles nearer the castle, off the opening ring, still EVENT_LAYOUT.gap from every other event. */
  private eventsNearer(step: number): void {
    if (step <= 0) return;
    const order = this.byDistance();
    const events = order.filter((i) => this.event[i] > 0 && Math.abs(this.tiles[i].r - MID_ROW) > 1);
    for (const e of events) {
      const others: number[] = [];
      for (let i = 0; i < NTILES; i++) if (this.event[i] > 0 && i !== e) others.push(i);
      const to = order.find(
        (i) =>
          this.zone(i) === this.zone(e) &&
          this.dist[i] < this.dist[e] &&
          this.dist[i] >= this.dist[e] - step &&
          this.dist[i] > 1 &&
          this.event[i] === 0 &&
          Math.abs(this.tiles[i].r - MID_ROW) > 1 &&
          others.every((j) => this.far(i, j) >= EVENT_LAYOUT.gap),
      );
      if (to === undefined) continue;
      this.event[to] = this.event[e];
      this.event[e] = 0;
    }
  }
}
