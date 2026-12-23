// A card that is turned over: the results' three, the recruits' ten, the expedition's three. The turn
// is two halves of a scaleX, the face put in at the edge between them, so there is one card on the
// screen and no 3D layer per card (ten of those cost a phone more than the match behind them). With
// "less motion" the face fades in instead.

import { motion } from '../../../view/motion';
import { play } from '../../anim';
import type { Reward } from '../core/reward';
import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon, rewardIcon, wholeCard } from './MetaIcon';
import { M } from './MetaLang';
import { rarityName, rewardName, rewardRarity, short, type Rarity } from './words';

export interface CardFace {
  icon: IconName;
  name: string;
  /** How many; not written for one. */
  n?: number;
  rarity?: Rarity;
  /** A line under the name: what a buff does, "New". */
  sub?: string;
}

/** A reward as a card's face. */
export const rewardFace = (r: Reward): CardFace => ({ icon: rewardIcon(r), name: rewardName(r), n: r.n, rarity: rewardRarity(r) ?? undefined });

/** Half a turn, ms. */
export const HALF_TURN_MS = 130;
const CLOSED = 0.02;
/** The empty fronts, by rarity: the frame around what the card shows. */
const FRONTS: readonly IconName[] = ['card_common', 'card_rare', 'card_epic', 'card_legendary'];

export class FlipCard {
  readonly el: HTMLButtonElement;
  private readonly side = el('span', 'm-side');
  private face: CardFace | null = null;

  constructor(private readonly onTap: () => void, private readonly back: IconName = 'card_back') {
    this.el = el('button', 'm-flip', this.side);
    this.el.type = 'button';
    this.el.addEventListener('click', () => this.onTap());
    this.reset();
  }

  /** Face up. */
  get up(): boolean {
    return this.face !== null;
  }

  /** Face down again. */
  reset(): void {
    this.face = null;
    this.el.className = 'm-flip';
    this.el.setAttribute('aria-label', M('ui.cardBack'));
    fill(this.side, wholeCard(this.back) ?? icon(this.back));
  }

  /** Turns it over; done when the face is flat. `dim`: shown for the look only (a card not picked). */
  async turn(face: CardFace, dim = false): Promise<void> {
    if (this.up) return;
    // set first: a second tap during the turn finds the card already up
    this.face = face;
    const calm = motion.reduce();
    await this.half(calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'scaleX(1)' }, { transform: `scaleX(${CLOSED})` }], 'ease-in');
    // turned face down again meanwhile (a new deal)
    if (this.face !== face) return;
    this.draw(face, dim);
    await this.half(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `scaleX(${CLOSED})` }, { transform: 'scaleX(1)' }], 'ease-out');
  }

  private draw(f: CardFace, dim: boolean): void {
    const q = f.rarity;
    // a picture of a whole card needs no front around it; its words go on a plate over it
    const whole = wholeCard(f.icon), front = !whole && q !== undefined ? wholeCard(FRONTS[q]!) : null;
    this.el.className = `m-flip up${q === undefined ? '' : ` q${q}`}${dim ? ' dim' : ''}${whole ? ' whole' : ''}`;
    const n = f.n !== undefined && f.n > 1 ? `×${short(f.n)}` : '';
    this.el.setAttribute('aria-label', [f.name, n, q === undefined ? '' : rarityName(q), f.sub ?? ''].filter(Boolean).join(', '));
    fill(this.side, front, whole ?? icon(f.icon), n && el('b', 'm-n', n), el('span', 'm-face', el('b', 'm-fitWord', f.name), f.sub && el('small', 'm-fitWord', f.sub)));
  }

  private async half(frames: Keyframe[], easing: string): Promise<void> {
    const a = play(this.side, frames as Parameters<typeof play>[1], HALF_TURN_MS, 0, { easing });
    // a cancelled turn (its panel closed) ends the same as a finished one
    await a?.finished.catch(() => undefined);
  }
}
