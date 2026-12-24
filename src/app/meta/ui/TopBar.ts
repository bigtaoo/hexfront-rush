// Over every page: who the player is (portrait, level, experience, power) and what they hold.

import { motion } from '../../../view/motion';
import { play } from '../../anim';
import { CurrencyPill } from './CurrencyPill';
import { el, fill, text } from './el';
import { Face } from './Face';
import type { IconName } from './iconList';
import { LevelBadge } from './LevelBadge';
import { MetaIcon } from './MetaIcon';
import { M } from './MetaLang';
import { ProgressBar } from './ProgressBar';
import { RedDot } from './RedDot';
import { short } from './words';

/** The number hops, and what it grew by rises into it, once the panel over it has gone. */
const HOP_MS = 320;
const RISE_MS = 1100;
const AFTER_MS = 180;

export interface TopPill {
  icon: IconName;
  value: number;
  /** For a screen reader. */
  name: string;
  onMore?: () => void;
}

export interface TopState {
  lv: number;
  xp: { value: number; max: number };
  power: number;
  /** The avatar frame worn (core/frames.ts). */
  frame: number;
  dot: boolean;
  pills: readonly TopPill[];
}

export class TopBar {
  readonly el: HTMLElement;
  private readonly face = new Face();
  private readonly lv = new LevelBadge(1);
  private readonly xp = new ProgressBar(0, 1, '', 'gold');
  private readonly power = el('b', 'm-powerN');
  private readonly powerBox = el('span', 'm-powerBox', new MetaIcon('st_power').el, this.power);
  private readonly dot = new RedDot();
  private readonly who = el('button', 'm-who');
  private readonly purse = el('div', 'm-purse');
  private pills: CurrencyPill[] = [];
  /** The power that is written there; the player's own may have grown since, under a panel. */
  private written = 0;
  private held = false;
  private s: TopState = { lv: 1, xp: { value: 0, max: 1 }, power: 0, frame: 0, dot: false, pills: [] };

  constructor(onWho: () => void) {
    this.who.type = 'button';
    this.who.addEventListener('click', onWho);
    this.who.append(this.face.el, el('span', 'm-whoText', el('span', 'm-whoTop', this.lv.el, this.powerBox), this.xp.el), this.dot.el);
    this.el = el('header', 'm-top', this.who, this.purse);
  }

  set(s: Partial<TopState>): void {
    const had = this.s.pills;
    this.s = { ...this.s, ...s };
    const { lv, xp, power, frame, dot, pills } = this.s;
    this.face.me(frame);
    this.lv.set(lv);
    this.xp.set(xp.value, xp.max, '');
    this.strength();
    this.dot.set(dot);
    this.who.setAttribute('aria-label', `${M('ui.sys.commander')}, ${M('ui.lv', { n: lv })}, ${M('ui.power')} ${power}`);
    const same = this.pills.length === pills.length && pills.every((p, i) => p.icon === had[i]!.icon && p.name === had[i]!.name && !p.onMore === !had[i]!.onMore);
    // the same purse with other sums: only the numbers change, and the one that grew hops
    if (same) return pills.forEach((p, i) => this.pills[i]!.set(p.value));
    this.pills = pills.map((p, i) => new CurrencyPill(p.icon, p.value, p.name, p.onMore && ((): void => this.s.pills[i]?.onMore?.())));
    fill(this.purse, ...this.pills.map((p) => p.el));
  }

  /** Something is over the bar, or it is off the screen: the power waits, so that it is seen to grow. */
  hold(on: boolean): void {
    this.held = on;
    this.strength();
  }

  private strength(): void {
    const { power } = this.s, more = power - this.written, was = this.written;
    if (!more || (this.held && was)) return;
    this.written = power;
    text(this.power, short(power));
    if (!was || more < 0 || motion.reduce()) return;
    play(this.power, [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], HOP_MS, AFTER_MS);
    const up = el('i', 'm-powerUp', `+${short(more)}`);
    up.setAttribute('aria-hidden', 'true');
    this.powerBox.append(up);
    const rise = play(up, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, transform: 'none', offset: 0.7 }, { opacity: 0, transform: 'translateY(-6px)' }], RISE_MS, AFTER_MS);
    if (rise) rise.onfinish = (): void => up.remove();
    else up.remove();
  }

  /** The words again, in another language. */
  redraw(): void {
    this.set({});
  }
}
