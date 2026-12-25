// The results panel's side of the match's rewards (result.ts keeps one). It loads the strip while the
// match is on, puts it into the card when the match's rewards are all in, offers the three cards when
// the entrance is over, and settles the card nobody picked when the results are left. Without the
// system in the build every method returns at once and nothing is loaded or written.

import { motion } from '../../../view/motion';
import { play, popFrames } from '../../anim';
import { lazy } from '../../../shared/lazy';
import type { MatchStats } from '../../matchStats';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import type { FlipHand } from './FlipHand';
import type { Haul } from './Haul';
import type { FlipState, ResultStrip, StripOpts } from './ResultStrip';
import type { RewardsSystem } from './rewards';

/** The strip's place in the entrance (result.ts REVEAL), after the stats and before the buttons. */
export const STRIP_AT = 330;
/** The three cards come up by themselves this long after the results: the entrance is over then
 *  (revealEnd) and the win has been seen. As the board behind would move again (result.ts
 *  BOARD_HOLD_MS), so that it is held on for them without a jerk between (D195). */
export const FLIP_AT = 1200;
/** And this long after, for the panel's own entrance over it. */
export const FLIP_HOLD_MS = 500;

/** While the results are up the strip looks this often whether an ad can be had for the other two
 *  cards: what it saw as the card was turned is not the last word (D561). */
const LOOK_MS = 1000;

/** The panels over the results: the home's shell, with its pages away. */
export interface Desk {
  open(id: 'rewards.flip' | 'rewards.board'): void;
  /** How many are up: nothing opens by itself over another. */
  readonly depth: number;
}

/** What it needs of the game. */
export interface ResultHost {
  readonly state: string;
  readonly hub: Pick<MetaHub, 'gate' | 'registry' | 'save'>;
  /** `stack` is null until the home is there: the results then offer no panel, and a card still
   *  owed is turned when they are left. */
  readonly meta: { readonly home: { readonly stack: Desk | null } };
  readonly stats: Pick<MatchStats, 'troops'>;
  readonly ads: { readonly busy: boolean; offer(p: 'flip_all'): 'free' | 'ad' | null };
}
/** The card's two halves stand side by side (index.html, .card.res): the strip goes under the score
 *  then, where there is room, and leaves the stats and the buttons theirs. */
const SIDE_BY_SIDE = '(max-height: 560px) and (min-aspect-ratio: 5/4)';
type StripClass = new (haul: Haul, o: StripOpts) => ResultStrip;

export class ResultRewards {
  private strip: ResultStrip | null = null;
  private Strip: StripClass | null = null;
  private loading: Promise<void> | null = null;
  /** Which results are up: an older one's timer or late chunk leaves them alone. */
  private turn = 0;
  /** The strip's looking (LOOK_MS). */
  private looking: ReturnType<typeof setInterval> | undefined;
  /** Till when the board behind should hold for the cards (performance.now ms). */
  private till = 0;

  constructor(private readonly g: ResultHost) {}

  /** Another screen comes up: a match begins (the strip is fetched meanwhile), or the results go. */
  leave(): void {
    const sys = this.system();
    if (!sys) return;
    void this.load();
    this.turn++;
    clearInterval(this.looking);
    // a strip on its way out does not grow a tile
    sys.onFlip = null;
    sys.settle();
  }

  /** The results come up; `counted`: a match of the player's own, not a replay. Before the match is
   *  said to be over, so what it pays finds the strip waiting. */
  show(panel: HTMLElement, counted: boolean): void {
    const sys = this.system();
    if (!sys) return;
    const turn = ++this.turn;
    clearInterval(this.looking);
    this.strip?.el.remove();
    this.strip = null;
    panel.classList.remove('m-rewards-on');
    sys.board = counted ? this.g.stats.troops.lines() : [];
    sys.onHaul = counted ? (h) => void this.haul(h, panel, turn) : null;
    sys.onFlip = (items, hand) => this.flipped(items, hand);
  }

  /** The board behind is to hold still at `now` for the cards coming in. */
  holds(now: number): boolean {
    return now < this.till;
  }

  private system(): RewardsSystem | null {
    const { gate, registry } = this.g.hub;
    return gate.built('rewards') ? registry.get('rewards') : null;
  }

  private async haul(h: Haul, panel: HTMLElement, turn: number): Promise<void> {
    const since = performance.now();
    if (h.hand) setTimeout(() => this.offer(h, turn), FLIP_AT);
    // loaded as a rule: then the strip is in the card before the results' first frame
    if (!this.Strip) await this.load();
    if (!this.Strip || turn !== this.turn || this.g.state !== 'result') return;
    const strip = (this.strip = new this.Strip(h, {
      flip: () => this.flipState(h.hand),
      open: this.g.meta.home.stack && ((id) => this.open(id, h.hand)),
      hub: this.g.hub,
    }));
    if (globalThis.matchMedia?.(SIDE_BY_SIDE).matches) panel.querySelector('.resL')!.append(strip.el);
    else panel.querySelector('#resStats')!.after(strip.el);
    panel.classList.add('m-rewards-on');
    if (h.hand) this.looking = setInterval(() => strip.look(), LOOK_MS);
    if (!motion.reduce()) play(strip.el, popFrames(false, 18), 280, Math.max(0, STRIP_AT - (performance.now() - since)));
  }

  /** Not the cards again while the ad for the other two is on its way: asked for from a second panel,
   *  it would be followed by another that brings nothing. */
  private open(id: 'rewards.flip' | 'rewards.board', hand: FlipHand | null): void {
    if (id === 'rewards.flip' && hand!.picked >= 0 && this.g.ads.busy) return;
    this.g.meta.home.stack?.open(id);
  }

  private flipState(hand: FlipHand | null): FlipState {
    if (!hand || hand.all) return 'none';
    return hand.picked < 0 ? 'pick' : (this.g.ads.offer('flip_all') ?? 'none');
  }

  private offer(h: Haul, turn: number): void {
    const desk = this.g.meta.home.stack;
    if (!desk || desk.depth > 0 || turn !== this.turn || this.g.state !== 'result' || this.g.ads.busy || h.hand!.picked >= 0) return;
    this.till = performance.now() + FLIP_HOLD_MS;
    desk.open('rewards.flip');
  }

  private flipped(items: readonly Reward[], hand: FlipHand): void {
    if (this.strip?.haul.hand === hand) this.strip.add(items);
  }

  /** The strip's chunk with the kit's styles and words; a network that fails is asked again next time. */
  private load(): Promise<void> {
    return (this.loading ??= lazy(() => import('../ui/besideGame'), 'results').then(async (m) => {
      await m.ResultStrip.ready();
      this.Strip = m.ResultStrip;
    }).catch(() => {
      this.loading = null;
    }));
  }
}
