// The recruits' table: nine cards face down, turned one at a time, or ten turned at once. It shows what
// was pulled and knows nothing of pools or prices. A turn the player has lights the cards: one paid for
// already (`give`), or one that costs no gems and is only taken as the card is turned (`free`).
//
// Of ten, nine lie three by three and the tenth under them. It is turned last and is the best of the
// ten, so the turn that ends the table is the one worth waiting for. Which pull it was is not said
// anywhere, and does not matter: the ten are one purchase.
//
// Nothing here holds the player up: a tap while the ten are turning lays them all open, and with "less
// motion" they are laid open at once.

import { motion } from '../../../view/motion';
import type { Cue } from '../../audio';
import { el } from '../ui/el';
import { FlipBoard } from '../ui/FlipBoard';
import type { CardFace } from '../ui/FlipCard';
import type { IconName } from '../ui/iconList';

export interface PullTableOpts {
  /** The next card costs no gems: it can be turned without a word from the button. */
  free: () => boolean;
  /** Takes that pull; null when it is not to be had after all. */
  take: () => CardFace | null;
  /** A turn began, or every card turned lies flat: what the panel says may have changed. */
  onChange: () => void;
  sound: (cue: Cue, vol?: number) => void;
}

const CARDS = 9;
const LEGENDARY = 3;
/** A turn is two animations, the second made when the first is over; one round more for good measure. */
const HALVES = 3;

const soon = (): Promise<void> => new Promise((r) => setTimeout(r));
const rank = (f: CardFace): number => f.rarity ?? 0;

export class PullTable {
  readonly el: HTMLElement;
  private readonly board: FlipBoard;
  /** Paid for and not turned yet. */
  private queue: CardFace[] = [];
  /** Cards turned on this deal, and those of them still moving. */
  private readonly up = new Set<number>();
  private moving = 0;
  private many = false;
  /** The rarity of the best of the ten. */
  private top = 0;
  /** Set while the cards are laid open at once: the one sound that is played for all of them. */
  private only: Cue | null = null;
  private hushed = false;

  constructor(private readonly o: PullTableOpts, private back?: IconName) {
    this.board = new FlipBoard({
      cards: CARDS, picks: 0, back,
      face: (i) => this.face(i),
      onTurn: () => this.flat(),
      sound: (cue, vol) => this.play(cue, vol),
    });
    this.el = el('div', 'm-recruit-table', this.board.el);
    // while the ten turn, the cards let a tap through to the table (recruit.css)
    this.el.addEventListener('click', () => {
      if (this.running) void this.finish();
    });
    this.deal(CARDS, 0);
    this.light();
  }

  /** The ten are turning. */
  get running(): boolean {
    return this.many && this.moving + this.board.left > 0;
  }

  /** A pull is paid for and its card not turned yet. */
  get waiting(): boolean {
    return this.queue.length > 0 && !this.many;
  }

  /** Cards are moving, or one is still to be turned: what is known already is not to be told yet. */
  get busy(): boolean {
    return this.moving > 0 || this.queue.length > 0;
  }

  /** One card can be turned now. */
  get lit(): boolean {
    return !this.many && this.board.left > 0;
  }

  /** A new table, for another pool. */
  clear(back?: IconName): void {
    this.back = back;
    this.queue = [];
    this.deal(CARDS, 0);
    this.light();
  }

  /** One more card to turn, paid for. */
  give(face: CardFace): void {
    if (this.many) this.deal(CARDS, 0);
    this.queue.push(face);
    this.light(true);
    this.o.onChange();
  }

  /** Turns a card for the player; the free ones too, on new cards when the old all lie open. */
  turn(): void {
    if (!this.lit) this.light(true);
    const i = Array.from({ length: CARDS }, (_, k) => k).find((k) => !this.up.has(k));
    if (this.lit && i !== undefined) void this.board.pick(i);
  }

  /** All of these at once, the best of them last. */
  async all(faces: readonly CardFace[]): Promise<void> {
    const best = faces.reduce((b, f, i) => (rank(f) > rank(faces[b]!) ? i : b), 0);
    this.top = rank(faces[best]!);
    this.queue = [...faces.filter((_, i) => i !== best), faces[best]!];
    this.deal(faces.length, faces.length);
    if (motion.reduce()) return this.finish();
    await this.board.pickAll();
  }

  /** Lays open what is still turning. */
  async finish(): Promise<void> {
    if (this.hushed) return;
    this.only = this.top === LEGENDARY ? 'legend' : this.top > 0 ? 'quest' : 'tap';
    this.hushed = true;
    for (let i = 0, n = this.board.left; n > 0 && i < CARDS + n; i++) void this.board.pick(i);
    await this.lay();
    this.hushed = false;
  }

  /** Ends the turns under way where they stand. */
  private async lay(): Promise<void> {
    for (let k = 0; k < HALVES && this.moving > 0; k++) {
      for (const a of this.board.el.getAnimations?.({ subtree: true }) ?? []) a.finish();
      await soon();
    }
  }

  private play(cue: Cue, vol?: number): void {
    if (this.hushed) {
      if (cue !== this.only) return;
      this.only = null;
    }
    this.o.sound(cue, vol);
  }

  private deal(cards: number, picks: number): void {
    this.up.clear();
    this.moving = 0;
    this.many = cards > CARDS;
    this.board.deal({ cards, picks, back: this.back });
    this.el.classList.toggle('ten', this.many);
    this.el.classList.toggle('run', this.many);
  }

  /** Lets one card be turned if there is a pull for it; also asked when a ticket or a new day came.
   *  Cards that all lie open stay until a pull is asked for (`anew`): they are what the player just
   *  got. */
  light(anew = false): void {
    if (this.lit || (!this.queue.length && !this.o.free())) return;
    if (this.many || this.up.size === CARDS) {
      if (!anew) return;
      this.deal(CARDS, 0);
    }
    this.board.allow();
  }

  private face(i: number): CardFace {
    this.up.add(i);
    this.moving++;
    const face = this.queue.shift() ?? this.o.take();
    // after the board has counted this turn: the next card need not wait until this one is flat
    queueMicrotask(() => {
      if (!face) this.clear(this.back);
      else if (!this.many) this.light();
      if (!this.many && motion.reduce()) void this.lay();
      this.o.onChange();
    });
    return face ?? { icon: this.back ?? 'card_back', name: '' };
  }

  private flat(): void {
    this.moving = Math.max(0, this.moving - 1);
    this.el.classList.toggle('run', this.running);
    if (!this.moving) this.o.onChange();
  }
}
