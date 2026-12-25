// The strip on the results (D404): all this match brought in one row of tiles, the commander's
// experience under it with the level it came to, and the ways to the three cards and the battle
// report. It lies in the game's own results card (index.html), so it carries its own `m-root` for the
// kit's colours. Loaded with the kit, never before a match has begun with the meta game there.

import type { Reward } from '../core/reward';
import { commanderLevel, COMMANDER_MAX, xpAt } from '../core/economy/commander';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import { el, fill, tap } from '../ui/el';
import { LevelBadge } from '../ui/LevelBadge';
import { AD_SVG } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M, metaLang } from '../ui/MetaLang';
import { ProgressBar } from '../ui/ProgressBar';
import { RewardTile } from '../ui/RewardTile';
import { dotted } from '../ui/words';
import type { Haul } from './Haul';
import type { Less } from './MatchPay';
import { type NextHub, NextUp } from './NextUp';
import '../ui/looks';
import './rewards.css';

/** What the button to the cards is for now: a card to turn, the other two for an ad or for nothing. */
export type FlipState = 'none' | 'pick' | 'ad' | 'free';
export interface StripOpts {
  flip: () => FlipState;
  /** Null: nothing opens a panel here (no shell yet), and there are no buttons. */
  open: ((id: 'rewards.flip' | 'rewards.board') => void) | null;
  hub: NextHub;
}

export class ResultStrip {
  readonly el: HTMLElement = el('div', 'm-root m-rewards-bar');
  private readonly goods = el('div', 'm-rewards-goods');
  private readonly next: HTMLElement = el('p', 'm-rewards-next');
  private readonly report: HTMLElement | null;
  /** What the button to the cards was drawn for. */
  private drawn: FlipState = 'none';

  constructor(readonly haul: Haul, private readonly o: StripOpts) {
    this.report = o.open && tap('m-rewards-report', () => o.open?.('rewards.board'), M('rewards.board'), icon('in_record'));
    this.draw();
    const says = this.says();
    fill(this.el, this.goods, says && el('p', 'm-rewards-why', says), haul.xp > 0 && this.road(), this.next);
    // the day's tasks count the match after the rewards do: read once all have heard of it
    queueMicrotask(() => this.ahead());
  }

  /** The words are there (the kit's and this system's, in the game's language). */
  static ready(): Promise<void> {
    return metaLang.load();
  }

  /** What the cards gave lies with the rest; the button follows. */
  add(items: readonly Reward[]): void {
    this.haul.add(items);
    this.draw();
    this.ahead();
  }

  /** The way to the cards has come or gone since it was drawn (an ad is there now, or was watched). */
  look(): void {
    if (this.flip() !== this.drawn) this.draw();
  }

  /** What the next match is good for. */
  private ahead(): void {
    fill(this.next, ...new NextUp(this.o.hub).lines().map((s) => el('span', '', s)));
  }

  /** The tiles and the button to the cards. */
  private draw(): void {
    const flip = (this.drawn = this.flip());
    const cards = flip !== 'none' && tap(
      `m-tile s m-rewards-cards${flip === 'pick' ? ' ready' : ''}`, () => this.o.open?.('rewards.flip'),
      flip === 'pick' ? M('rewards.flip') : M('rewards.flipRest') + (flip === 'ad' ? ` (${M('ui.ad')})` : ''), icon('card_back'), el('b', 'm-n', flip === 'pick' ? '?' : '+2'), flip === 'ad' && film(),
    );
    fill(this.goods, ...this.haul.items.map((r) => new RewardTile(r, { size: 's', still: !this.o.open }).el), cards, this.report);
  }

  private flip(): FlipState {
    return this.o.open ? this.o.flip() : 'none';
  }

  /** The words under the goods, in one paragraph: a phone on its side has no room for two. */
  private says(): string {
    const { less, bag } = this.haul;
    return dotted([less && this.why(less), bag !== null && (bag ? M('gear.near', { n: bag }) : M('gear.bagFull'))].filter((s): s is string => !!s));
  }

  /** The cut in the pay, with the numbers it goes by. */
  private why(l: Less): string {
    if (l.why === 'online') return M('rewards.lessOnline', { n: REWARDS_ECONOMY.onlineDaily });
    const { need, mine, pct, cards } = l;
    return M('rewards.lessStage', { need, mine, pct, cards });
  }

  private road(): HTMLElement {
    const { was, now, lvWas, lv } = this.haul.road, up = lv > lvWas;
    const floor = xpAt(lv), top = lv >= COMMANDER_MAX ? 0 : xpAt(lv + 1) - floor;
    const at = (xp: number): number => (top ? Math.max(0, xp - floor) : 1);
    const says = up ? M('rewards.levelUp', { n: lv }) : M('rewards.xp', { n: this.haul.xp });
    const bar = new ProgressBar(commanderLevel(was) === lv ? at(was) : 0, top || 1, says, up ? 'gold' : '');
    // it fills once the strip is in (the results' entrance, result.ts)
    setTimeout(() => bar.set(at(now), top || 1, says), FILL_AT);
    return el('div', `m-rewards-xp${up ? ' up' : ''}`, new LevelBadge(lv).el, bar.el);
  }
}
/** The ad sign in the tile's corner. */
function film(): HTMLElement {
  const s = el('span', 'm-ad');
  s.innerHTML = AD_SVG;
  return s;
}
/** After the strip has popped in, ms from its making. */
const FILL_AT = 620;
