// Short words that come and go by themselves: "Not enough crowns". One at a time, in order; the same
// words again only keep the one on the screen, so a button tapped five times says it once.

import { motion } from '../../../view/motion';
import { enterFrames, exitFrames, play } from '../../anim';
import { el } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';

interface Line {
  text: string;
  icon?: IconName;
}

export const TOAST_MS = 1900;
const FADE_MS = 160;
/** The queue's length: a word said ten seconds late says nothing. */
const KEEP = 3;

export class ToastQueue {
  readonly el: HTMLElement = el('div', 'm-toasts');
  private readonly queue: Line[] = [];
  private up: Line | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.el.setAttribute('role', 'status');
  }

  show(text: string, ico?: IconName): void {
    if (this.up?.text === text) return this.hold();
    if (this.queue.some((l) => l.text === text)) return;
    this.queue.push({ text, icon: ico });
    if (this.queue.length > KEEP) this.queue.shift();
    if (!this.up) this.next();
  }

  /** Takes it all down (the shell closed). */
  clear(): void {
    this.queue.length = 0;
    this.up = null;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.el.replaceChildren();
  }

  private next(): void {
    const l = this.queue.shift();
    this.up = l ?? null;
    if (!l) return this.el.replaceChildren();
    const t = el('div', 'm-toast', l.icon && icon(l.icon), el('span', '', l.text));
    this.el.replaceChildren(t);
    play(t, enterFrames(motion.reduce(), 10), FADE_MS);
    this.hold();
  }

  private hold(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const t = this.el.firstElementChild;
      if (t) play(t, exitFrames(), FADE_MS, 0, { fill: 'forwards' });
      this.timer = setTimeout(() => this.next(), FADE_MS);
    }, TOAST_MS);
  }
}
