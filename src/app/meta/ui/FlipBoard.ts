// A deal of face-down cards and how many of them may be turned: one of three after a match, all ten of
// a recruit. What a card is, is asked for as it is turned (`face`), so a system may roll it then or
// have it ready; the board only counts the turns and never lets one more through.

import type { Cue } from '../../audio';
import { el, fill } from './el';
import { FlipCard, type CardFace } from './FlipCard';
import type { IconName } from './iconList';

export interface FlipBoardOpts {
  cards: number;
  /** How many the player may turn; a rewarded ad adds one with `allow`. */
  picks: number;
  /** The face of card `i`, the `nth` one turned (0-based). */
  face: (i: number, nth: number) => CardFace;
  /** After each card is up, and once when the last allowed one is. */
  onTurn?: (i: number, nth: number) => void;
  onDone?: () => void;
  sound?: (cue: Cue, vol?: number) => void;
  back?: IconName;
}

/** Between two cards turned by "turn all", ms. */
export const STAGGER_MS = 90;
const TURN_VOL = 0.6;
const LEGENDARY = 3;

export class FlipBoard {
  readonly el: HTMLElement = el('div', 'm-deal');
  private cards: FlipCard[] = [];
  private turned = 0;
  private picks = 0;

  constructor(private o: FlipBoardOpts) {
    this.deal(o);
  }

  /** New cards, face down. */
  deal(o: Partial<FlipBoardOpts> = {}): void {
    this.o = { ...this.o, ...o };
    this.turned = 0;
    this.picks = Math.min(this.o.picks, this.o.cards);
    this.cards = Array.from({ length: this.o.cards }, (_, i) => new FlipCard(() => void this.pick(i), this.o.back));
    this.el.classList.toggle('many', this.o.cards > 5);
    fill(this.el, ...this.cards.map((c) => c.el));
    this.arm();
  }

  /** Turns still open. */
  get left(): number {
    return this.picks - this.turned;
  }

  /** One more card may be turned (the ad was watched to its end). */
  allow(n = 1): void {
    this.picks = Math.min(this.cards.length, this.picks + n);
    this.arm();
  }

  /** The player's pick, or a script's. */
  async pick(i: number): Promise<void> {
    const c = this.cards[i];
    if (!c || c.up || this.left <= 0) return;
    const nth = this.turned++;
    const face = this.o.face(i, nth);
    this.arm();
    this.o.sound?.('tap', TURN_VOL);
    await c.turn(face);
    if (this.cards[i] !== c) return; // dealt anew during the turn
    if (face.rarity !== undefined && face.rarity > 0) this.o.sound?.(face.rarity === LEGENDARY ? 'legend' : 'quest');
    this.o.onTurn?.(i, nth);
    if (nth + 1 === this.picks) this.o.onDone?.();
  }

  /** The rest of the allowed turns, one shortly after the other. */
  async pickAll(): Promise<void> {
    const down = this.cards.flatMap((c, i) => (c.up ? [] : [i])).slice(0, this.left);
    await Promise.all(down.map(async (i, k) => {
      if (k) await new Promise((r) => setTimeout(r, k * STAGGER_MS));
      await this.pick(i);
    }));
  }

  /** Shows what the cards left lying were, dimmed; with `only`, that one alone. No turn is counted and
   *  nothing is given. */
  async showRest(face: (i: number) => CardFace, only?: number): Promise<void> {
    this.picks = this.turned;
    this.arm();
    await Promise.all(this.cards.map((c, i) => (c.up || (only !== undefined && i !== only) ? undefined : c.turn(face(i), true))));
  }

  /** Only a card that can still be turned is a button to press. */
  private arm(): void {
    for (const c of this.cards) c.el.disabled = c.up || this.left <= 0;
    this.el.classList.toggle('open', this.left > 0);
  }
}
