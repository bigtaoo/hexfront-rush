// Which of the cards the player can pay for print their number (D311). D212 folded the prices out
// of reach into a grey coin; what was left by mid-game was still a dozen white "35"s around the
// castle, one on every open tile, and over the troops on half of them. Every card of a kind costs
// the same (D81), so the number is only needed where the eye is: the few cards of each price
// nearest the middle of the screen print it, a card on open ground (the front) counting as nearer;
// the rest of what can be bought folds to a small GOLD coin, which still says "this one can be paid
// for" against the grey of the ones out of reach.
//
// Reads only where a card is and what its visible kind costs: a face-down card's content plays no
// part (the hidden-cards rule). Typed arrays sized once, refilled each frame: no objects per frame.

/** How many cards of one price print it. Two, not one: a lone number reads as a label on that one
 *  card, two as "this is what these cost". */
export const PER_COST = 2;
/** A card on open ground (not yet the player's) counts as this much nearer: it is where the front
 *  is, and the card the player is about to reach for. */
export const FRONT_K = 0.55;
/** A card that printed its number last frame counts as this much nearer, so the numbers do not
 *  hop from card to card as the camera drifts. */
export const KEEP_K = 0.7;

export class PriceSpots {
  private tile = new Int32Array(64);
  private cost = new Int32Array(64);
  private score = new Float64Array(64);
  private n = 0;
  /** The tiles whose card prints its number, as of the last pick. */
  readonly lit = new Set<number>();

  /** Starts a frame's count. */
  begin(): void {
    this.n = 0;
  }

  /** A card the player can pay for, at squared distance `d2` from the middle of the screen (view
   *  units), on open ground or not. */
  offer(tile: number, cost: number, d2: number, front: boolean): void {
    if (this.n === this.tile.length) this.grow();
    let s = front ? d2 * FRONT_K * FRONT_K : d2;
    if (this.lit.has(tile)) s *= KEEP_K * KEEP_K;
    this.tile[this.n] = tile;
    this.cost[this.n] = cost;
    this.score[this.n] = s;
    this.n++;
  }

  /** Picks, per price, the PER_COST nearest cards offered since begin() into `lit`. */
  pick(): void {
    const lit = this.lit, n = this.n, cost = this.cost, score = this.score;
    lit.clear();
    for (let i = 0; i < n; i++) {
      // a card is picked when fewer than PER_COST cards of its price are nearer (ties: lower index)
      let ahead = 0;
      for (let j = 0; j < n && ahead < PER_COST; j++) {
        if (j === i || cost[j] !== cost[i]) continue;
        if (score[j]! < score[i]! || (score[j] === score[i] && j < i)) ahead++;
      }
      if (ahead < PER_COST) lit.add(this.tile[i]!);
    }
  }

  private grow(): void {
    const m = this.tile.length * 2;
    const t = new Int32Array(m), c = new Int32Array(m), s = new Float64Array(m);
    t.set(this.tile);
    c.set(this.cost);
    s.set(this.score);
    this.tile = t;
    this.cost = c;
    this.score = s;
  }
}
