// Which of the cards the player can pay for print their number (D311, D342). D212 folded the prices
// out of reach into a grey coin; what was left by mid-game was still a dozen white "35"s around the
// castle, one on every open tile, and over the troops on half of them. Every card of a kind costs
// the same (D81), so the number is only needed where the eye is.
//
// D311 lit the two cards of each PRICE nearest the middle of the screen, and that was too few: the
// tower and the 100 barracks shared their two, the mine and the 50 barracks theirs, and a board of
// helmets you could buy read as a board of helmets with no price on them (D342). Now:
//  - every card in reach within NEAR tiles of the middle of the screen prints it -- where the eye is,
//    every price is read straight off the board;
//  - beyond that, the PER_KIND nearest cards of each KIND (OFFER_LIST index, so each barracks level
//    on its own) print it, a card on open ground (the front) counting as nearer;
//  - the rest of what can be bought folds to a GOLD coin, which still says "this one can be paid
//    for" against the grey of the ones out of reach; its kind and level are on the stamp itself.
//
// Reads only where a card is and its visible kind: a face-down card's content plays no part (the
// hidden-cards rule). Typed arrays sized once, refilled each frame: no objects per frame.

/** How many cards of one kind print their price, past the ring. Two, not one: a lone number reads
 *  as a label on that one card, two as "this is what these cost". */
export const PER_KIND = 2;
/** The ring round the middle of the screen in which every card in reach prints its price, in tiles
 *  (the board's own units, unforeshortened). 2.5 holds the two rings round the centre tile and most
 *  of the third: the dozen-odd cards a thumb on that part of the board picks from. */
export const NEAR = 2.5;
/** A card on open ground (not yet the player's) counts as this much nearer for its kind's picks: it
 *  is where the front is, and the card the player is about to reach for. */
export const FRONT_K = 0.55;
/** A card that printed its number last frame counts as this much nearer for its kind's picks, so
 *  the numbers do not hop from card to card as the camera drifts. */
export const KEEP_K = 0.7;
/** ...and keeps its number out to this much past the ring, so one at the ring's edge does not blink
 *  as the camera drifts across it. Smaller than 1 / KEEP_K: that would grow the ring by half. */
export const RING_KEEP = 1.15;

export class PriceSpots {
  private tile = new Int32Array(64);
  private kind = new Int32Array(64);
  private score = new Float64Array(64);
  private near = new Uint8Array(64);
  private n = 0;
  /** The tiles whose card prints its number, as of the last pick. */
  readonly lit = new Set<number>();

  /** Starts a frame's count. */
  begin(): void {
    this.n = 0;
  }

  /** A card the player can pay for, of kind `kind` (its OFFER_LIST index), at squared distance `d2`
   *  from the middle of the screen (tiles), on open ground or not. */
  offer(tile: number, kind: number, d2: number, front: boolean): void {
    if (this.n === this.tile.length) this.grow();
    const was = this.lit.has(tile), r = was ? NEAR * RING_KEEP : NEAR;
    this.tile[this.n] = tile;
    this.kind[this.n] = kind;
    this.score[this.n] = (front ? d2 * FRONT_K * FRONT_K : d2) * (was ? KEEP_K * KEEP_K : 1);
    this.near[this.n] = d2 <= r * r ? 1 : 0;
    this.n++;
  }

  /** Lights every card offered since begin() inside the ring, and per kind the PER_KIND nearest of
   *  the rest, into `lit`. */
  pick(): void {
    const lit = this.lit, n = this.n, kind = this.kind, score = this.score, near = this.near;
    lit.clear();
    for (let i = 0; i < n; i++) {
      if (near[i]) {
        lit.add(this.tile[i]!);
        continue;
      }
      // picked when fewer than PER_KIND cards of its kind outside the ring are nearer (ties: lower index)
      let ahead = 0;
      for (let j = 0; j < n && ahead < PER_KIND; j++) {
        if (j === i || near[j] || kind[j] !== kind[i]) continue;
        if (score[j]! < score[i]! || (score[j] === score[i] && j < i)) ahead++;
      }
      if (ahead < PER_KIND) lit.add(this.tile[i]!);
    }
  }

  private grow(): void {
    const m = this.tile.length * 2;
    const t = new Int32Array(m), k = new Int32Array(m), s = new Float64Array(m), r = new Uint8Array(m);
    t.set(this.tile);
    k.set(this.kind);
    s.set(this.score);
    r.set(this.near);
    this.tile = t;
    this.kind = k;
    this.score = s;
    this.near = r;
  }
}
