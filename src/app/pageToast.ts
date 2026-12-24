// One short line over everything the page shows (D657). The meta screens have their own queue
// (meta/ui/ToastQueue.ts), but it lives in the shell and is out of sight on the game's own panels, and
// nothing outside the meta chunk may load it. This one is for what can happen on any screen: an ad
// that would not play, a button whose action failed.
//
// One line at a time and the newest wins: these answer the player's last tap, and an older answer
// waiting behind it would be about another button. Its look is in index.html (.pageToast).

import { motion } from '../view/motion';
import { enterFrames, exitFrames, play } from './anim';

export const PAGE_TOAST_MS = 2600;
const FADE_MS = 160;

export class PageToast {
  private el: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  show(text: string): void {
    this.drop();
    const e = document.createElement('div');
    e.className = 'pageToast';
    // said aloud as it comes in: a status region has to stand there before its words do
    e.setAttribute('role', 'alert');
    e.textContent = text;
    document.body.append(e);
    this.el = e;
    play(e, enterFrames(motion.reduce(), 10), FADE_MS);
    this.timer = setTimeout(() => {
      play(e, exitFrames(), FADE_MS, 0, { fill: 'forwards' });
      this.timer = setTimeout(() => this.drop(), FADE_MS);
    }, PAGE_TOAST_MS);
  }

  private drop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.el?.remove();
    this.el = null;
  }
}

/** The page's own; tests make theirs. */
export const pageToast = new PageToast();
