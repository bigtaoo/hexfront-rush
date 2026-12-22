// The three cards after a fight won: one is turned and counts for the rest of the run, the other two
// are then shown for what they were. The buff is in the save before the card has finished turning;
// closing the panel first keeps the same three for later.

import type { MetaDeps } from '../core/metaDeps';
import { el } from '../ui/el';
import { FlipBoard } from '../ui/FlipBoard';
import type { CardFace } from '../ui/FlipCard';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { BUFFS } from './buffs';
import { buffIcon, buffName, buffWhat } from './expedText';
import './exped.css';

export class BuffPanel implements MetaPanel {
  /** The cards on the table (BUFFS indices), kept past the pick for a build in another language. */
  private hand: number[] | null = null;
  private picked = -1;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('exped.buffs');
  }

  /** `arg`: called when a card was turned. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const exped = this.deps.hub.registry.get('exped'), hand = (this.hand ??= exped.hand());
    if (!hand) {
      ctx.body.append(el('p', 'm-hint m-exped-hint', M('ui.empty')));
      return;
    }
    const done = new MetaButton({ label: M('ui.ok'), onTap: () => ctx.close() });
    const draw = (): void => {
      done.set({ off: this.picked < 0 });
      done.el.classList.toggle('m-exped-gone', this.picked < 0); // its room is kept: nothing moves
    };
    const rest = (): void => {
      void board.showRest((i) => this.face(hand[i]!)).then(() => {
        [...board.el.children].forEach((c, i) => c.classList.toggle('dim', i !== this.picked));
      });
    };
    const board: FlipBoard = new FlipBoard({
      cards: hand.length, picks: this.picked < 0 ? 1 : 0,
      face: (i) => {
        if (exped.pick(i) !== null) this.picked = i;
        return this.face(hand[i]!);
      },
      onDone: () => {
        draw();
        if (ctx.alive) rest();
        if (typeof arg === 'function') arg();
      },
      sound: (cue, vol) => ctx.sound(cue, vol),
    });
    if (this.picked >= 0) rest();
    draw();
    ctx.body.append(el('div', 'm-exped-cards', board.el, el('p', 'm-hint m-exped-hint', M('exped.buffsHint'))));
    ctx.foot.append(done.el);
  }

  private face(i: number): CardFace {
    const b = BUFFS[i]!;
    return { icon: buffIcon(b), name: buffName(b), sub: buffWhat(b) };
  }
}
