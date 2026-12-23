// What an arena match did to the climb, on the results: the badge, the points running into the bar and
// over into the next tier's, the number itself, and under it what is worth a banner -- a row of wins, a
// promotion match coming up, won or lost, a tier reached, a new ground.

import { motion } from '../../../view/motion';
import { KING, nextBig } from '../core/tierTable';
import { ARENA_ECONOMY } from '../core/economy/arena';
import { el, text } from '../ui/el';
import { MetaIcon } from '../ui/MetaIcon';
import { M, metaLang } from '../ui/MetaLang';
import { ProgressBar } from '../ui/ProgressBar';
import { GroundTile } from './GroundTile';
import { bigOf, roomOf, streakMore, type Climb } from './Ladder';
import { groundName, signed, tierIcon, tierName } from './tierFace';
import '../ui/kit.css';
import '../ui/parts.css';
import './arena.css';

/** The bar's own time for one stretch (kit.css, .m-fill's transition), ms, with a breath after. */
const FILL = 420;

export class ClimbStrip {
  readonly el = el('div', 'm-root m-arena-bar');
  private readonly badge: MetaIcon;
  private readonly name = el('b', 'm-arena-name');
  private readonly bar = new ProgressBar(0, 1, 'count', 'gold');
  private timers: Array<ReturnType<typeof setTimeout>> = [];

  constructor(private readonly c: Climb) {
    const { from, to, points } = c;
    this.badge = new MetaIcon(tierIcon(from.rank), 'l');
    this.at(from);
    this.el.append(el(
      'div', 'm-arena-climb', this.badge.el, el('div', 'm-arena-far', this.name, this.bar.el),
      points !== 0 && el('b', `m-arena-pts ${points > 0 ? 'up' : 'down'}`, signed(points)),
    ), ...this.banners());
    if (bigOf(to.rank) > bigOf(from.rank)) {
      this.el.append(el('div', 'm-arena-ground', new GroundTile(bigOf(to.rank), true).el, el('b', '', M('arena.newGround', { s: groundName(to.rank) }))));
    }
  }

  /** What it is drawn with: to be waited for before the first. */
  static ready(): Promise<void> {
    return metaLang.load();
  }

  /** Runs the points in from `after` ms on. */
  run(after: number): void {
    const { from, to } = this.c;
    if (motion.reduce()) return this.at(to);
    const step = (ms: number, f: () => void): void => void this.timers.push(setTimeout(f, ms));
    if (from.rank === to.rank) return step(after, () => this.at(to));
    // over the edge of a small tier: to the end of this one, then the next from its other end, until
    // the one the points come to rest in
    const up = to.rank > from.rank, by = up ? 1 : -1;
    let at = after;
    for (let rank = from.rank; rank !== to.rank; rank += by) {
      step(at, () => this.at({ rank, pts: up ? roomOf(rank) : 0 }));
      step(at + FILL, () => {
        this.at({ rank: rank + by, pts: up ? 0 : roomOf(rank + by) });
        this.badge.el.classList.add(up ? 'up' : 'down');
      });
      at += FILL * 2;
    }
    step(at, () => this.at(to));
  }

  drop(): void {
    for (const t of this.timers.splice(0)) clearTimeout(t);
  }

  private at({ rank, pts }: Climb['from']): void {
    const king = rank >= KING;
    this.badge.set(tierIcon(rank));
    text(this.name, tierName(rank));
    this.bar.set(king ? 1 : pts, king ? 1 : roomOf(rank), king ? M('arena.points', { n: pts }) : 'count');
  }

  private banners(): HTMLElement[] {
    const { promo, won, from, to, streak, due, more } = this.c, out: HTMLElement[] = [];
    const say = (cls: string, words: string): void => void out.push(el('p', `m-arena-banner ${cls}`, words));
    if (to.rank > from.rank) say('gold', M('arena.promoted', { s: tierName(to.rank) }));
    if (promo && !won) say('', M('arena.promoLost', { n: ARENA_ECONOMY.promoKeep }));
    if (due) say('gold', M('arena.due', { s: tierName(nextBig(to.rank).rank) }));
    // the streak's points are named only where all of them went in: the number above has them in it
    const told = more > 0 && more === streakMore(streak);
    if (streak >= 3) say('', M('arena.streak', { n: streak }) + (told ? ` · ${M('arena.streakMore', { n: signed(more) })}` : ''));
    return out;
  }
}
