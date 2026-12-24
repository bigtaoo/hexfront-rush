// The three cards after a win (D401, D402): one to turn, then what the other two were, and both of
// them for one ad (or for nothing with the month card). What is given is in the save before the card
// has finished turning; the panel only shows it.
//
// Where the platform has no ads and the day's free turn of the rest is used up, the other two stay
// face down (D660): there is no way to them, and turned up they would only say what was missed.

import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { el } from '../ui/el';
import { FlipBoard } from '../ui/FlipBoard';
import { rewardFace } from '../ui/FlipCard';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { HAND, type FlipHand } from './FlipHand';
import './rewards.css';

/** An ad that has said nothing for this long may be asked for again: a tap waiting behind another ad is
 *  forgotten when a later one takes its place (Ads.watch), and its answer then never comes. Longer than
 *  a platform is given to bring an ad onto the screen (AD_START_MS, 15 s); under one that is on the
 *  screen nobody taps here. */
export const ASK_AGAIN_MS = 20_000;

export class FlipPanel implements MetaPanel {
  private stop: (() => void) | null = null;
  /** An ad was asked for: a second tap would wait behind it and play another for nothing. Until it
   *  answers, or ASK_AGAIN_MS. */
  private asked: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'ads'>) {}

  title(): string {
    return M('rewards.flip');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, rewards = hub.registry.get('rewards'), hand = rewards.hand;
    if (!hand) {
      ctx.body.append(el('p', 'm-hint m-rewards-hint', M('ui.empty')));
      return;
    }
    const hint = el('p', 'm-hint m-rewards-hint', M('rewards.flipHint'));
    const rest = new MetaButton({ label: '', kind: 'gold', onTap: () => this.takeRest(ctx, hand, board, draw) });
    const done = new MetaButton({ label: M('ui.ok'), kind: 'wood', onTap: () => ctx.close() });
    const draw = (): void => {
      const open = hand.picked < 0, offer = open || hand.all ? null : this.deps.ads.offer('flip_all');
      // off as well as out of sight: Enter takes the panel's main button, seen or not (MetaKeys)
      rest.set({ label: M('rewards.flipRest'), ad: offer === 'ad', off: !offer });
      done.set({ off: open });
      // and once there is a choice it closes: a key does not start an ad
      done.el.toggleAttribute('data-main', !open);
      rest.el.classList.toggle('hidden', !offer);
      // these keep their room: nothing moves under the thumb as a card turns
      hint.classList.toggle('m-rewards-gone', !open);
      done.el.classList.toggle('m-rewards-gone', open);
    };
    const rests = (): void => {
      const only = this.outOfReach(hand) ? hand.picked : undefined;
      void board.showRest(lying, only).then(() => this.light(board, hand));
    };
    const lying = (i: number): ReturnType<typeof rewardFace> => rewardFace(hand.cards[i]!);
    const board: FlipBoard = new FlipBoard({
      cards: HAND, picks: hand.picked < 0 ? 1 : 0,
      face: (i) => {
        const got: Reward | undefined = rewards.pick(i)?.[0];
        return got ? rewardFace(got) : lying(i);
      },
      onDone: () => {
        draw();
        if (ctx.alive) rests();
      },
      sound: (cue, vol) => ctx.sound(cue, vol),
    });
    // built again after the pick (another language, opened again from the results)
    if (hand.picked >= 0) rests();
    draw();
    ctx.body.append(el('div', 'm-rewards-flip', board.el, hint));
    ctx.foot.append(rest.el, done.el);
    // the results were left under the panel and the card turned by itself: nothing to pick here now
    this.stop = hub.bus.on('grant', ({ from }) => {
      if (from === 'flip' && rewards.hand !== hand && ctx.alive) ctx.close();
    });
  }

  drop(): void {
    this.stop?.();
    this.stop = null;
    this.answered();
  }

  /** Nothing brings the other two: no ads here, and none left for nothing. */
  private outOfReach(hand: FlipHand): boolean {
    return !hand.all && this.deps.hub.quota.adless() && !this.deps.ads.offer('flip_all');
  }

  /** The ad's answer may come after the panel is gone, or never: the button waits for nothing. */
  private takeRest(ctx: PanelCtx, hand: FlipHand, board: FlipBoard, draw: () => void): void {
    if (this.asked !== null) return;
    this.asked = setTimeout(() => this.answered(), ASK_AGAIN_MS);
    const { hub, ads } = this.deps, free = ads.offer('flip_all') === 'free';
    ads.watch('flip_all', (earned) => {
      this.answered();
      const got = earned ? hub.registry.get('rewards').takeRest(hand, free) : null;
      if (!ctx.alive) return;
      draw();
      if (!got) return;
      this.light(board, hand);
      void ctx.gain(got);
    });
  }

  private answered(): void {
    if (this.asked !== null) clearTimeout(this.asked);
    this.asked = null;
  }

  /** The cards that were given stand in full colour, the others stay dimmed. */
  private light(board: FlipBoard, hand: FlipHand): void {
    [...board.el.children].forEach((c, i) => c.classList.toggle('dim', !hand.all && i !== hand.picked));
  }
}
