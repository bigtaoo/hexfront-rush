// Words that must stay in the box they are in: the buttons and tabs by the menu's own fits (dom.ts),
// whatever carries `fit1` (one line, no wrapping) and `m-fitWord` (it wraps, but between words only)
// by the same steps. A panel changes its words while it is up, in thirteen languages, so the fit
// looks for that itself: no panel has to ask.

import { fitButtons, fitFont, fitTabs } from '../../dom';

/** Changing every second and never wider than before: not worth measuring the panel again for. */
const STEADY = '.m-clock, .m-toasts, .m-dot';
export const ONE_LINE = '.fit1, .m-title, .m-heroName, .m-lbl1, .m-fitWord';

export class MetaFit {
  private readonly watch: MutationObserver | null;
  private frame = 0;

  constructor(private readonly root: HTMLElement) {
    this.watch = typeof MutationObserver === 'undefined' ? null : new MutationObserver((all) => {
      if (all.some((m) => !this.steady(m.target))) this.soon();
    });
  }

  /** From now on, until `stop`. A fit writes styles only, which is not looked at: it cannot call itself. */
  start(): void {
    this.watch?.observe(this.root, { childList: true, characterData: true, subtree: true });
    window.addEventListener('resize', this.soon);
    this.now();
  }

  stop(): void {
    this.watch?.disconnect();
    window.removeEventListener('resize', this.soon);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** All that changed in one frame is measured once. */
  readonly soon = (): void => {
    this.frame ||= requestAnimationFrame(() => this.now());
  };

  now(): void {
    this.frame = 0;
    // a red dot hangs over its button's edge and would be measured as a very long word
    this.root.classList.add('m-fitting');
    fitButtons(this.root);
    fitTabs(this.root);
    for (const e of this.root.querySelectorAll<HTMLElement>(ONE_LINE)) {
      const fits = (): boolean => e.scrollWidth <= e.clientWidth;
      e.style.removeProperty('font-size');
      e.classList.remove('m-cut');
      if (!e.getClientRects().length || fits()) continue;
      fitFont(parseFloat(getComputedStyle(e).fontSize) || 14, (f) => {
        e.style.fontSize = `${f}px`;
        return fits();
      });
      e.classList.toggle('m-cut', !fits());
    }
    this.root.classList.remove('m-fitting');
  }

  private steady(n: Node): boolean {
    const e = n instanceof Element ? n : n.parentElement;
    return !!e?.closest(STEADY);
  }
}
