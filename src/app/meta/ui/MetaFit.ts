// Words that must stay in the box they are in: the buttons and tabs by the menu's own fits (dom.ts),
// whatever carries `fit1` (one line, no wrapping) and `m-fitWord` (it wraps, but between words only)
// by the same steps. A panel changes its words while it is up, in thirteen languages, so the fit
// looks for that itself: no panel has to ask. It looks at the panel or the bar the change was in, and
// measures in there what is new or no longer what it was (D679).

import { wordRoom, wordWidth } from '../../dom';
import { FitPass } from './FitPass';

/** Changing every second and never wider than before: not worth measuring the panel again for. */
const STEADY = '.m-clock, .m-toasts, .m-dot';
export const ONE_LINE = '.fit1, .m-title, .m-heroName, .m-lbl1, .m-fitWord';
/** What a change stays in: a page or a panel, and the bars above and below the page. */
const PLACE = '.m-layer, .m-top, .m-bar';

/** How large it is drawn against how it is laid out: a panel coming up is still growing. The laid out
 *  width is a whole number, so what is off by less than that is no growing. */
const drawn = (e: HTMLElement): number => {
  const by = e.getBoundingClientRect().width / e.offsetWidth;
  return Math.abs(by - 1) > 0.02 && by > 0 && by < Infinity ? by : 1;
};

export class MetaFit {
  private readonly watch: MutationObserver | null;
  private frame = 0;
  /** Where something has changed since the last fit. */
  private readonly places = new Set<HTMLElement>();
  /** In this order: a button's size is what the words in it start from. */
  private readonly passes = [
    new FitPass({
      pick: '.btn', size: 16, oneLine: true, parts: (b) => [b],
      fits: (b) => {
        const cs = getComputedStyle(b);
        return wordRoom(b.clientWidth, parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight), wordWidth(b, drawn(b))) >= 0;
      },
    }),
    new FitPass({ pick: '.tabs', size: 14, parts: (row) => [...row.querySelectorAll<HTMLElement>('.tab')], fits: (row) => row.scrollWidth <= row.clientWidth + 1 }),
    new FitPass({ pick: ONE_LINE, size: 14, cuts: true, parts: (e) => [e], fits: (e) => e.scrollWidth <= e.clientWidth }),
  ];

  constructor(private readonly root: HTMLElement) {
    this.watch = typeof MutationObserver === 'undefined' ? null : new MutationObserver((all) => {
      for (const m of all) this.changed(m.target);
    });
  }

  /** From now on, until `stop`. A fit writes styles only, which is not looked at: it cannot call itself. */
  start(): void {
    this.watch?.observe(this.root, { childList: true, characterData: true, subtree: true });
    window.addEventListener('resize', this.all);
    document.fonts?.addEventListener('loadingdone', this.all);
    this.places.add(this.root);
    this.now();
  }

  stop(): void {
    this.watch?.disconnect();
    window.removeEventListener('resize', this.all);
    document.fonts?.removeEventListener('loadingdone', this.all);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** The screen or the letters are others. */
  private readonly all = (): void => {
    for (const p of this.passes) p.forget();
    this.places.add(this.root);
    this.soon();
  };

  private changed(at: Node): void {
    const e = at instanceof Element ? at : at.parentElement;
    if (!e || e.closest(STEADY)) return;
    // a panel come or gone is no change in one: what was under it may be seen again
    this.places.add(e.closest<HTMLElement>(PLACE) ?? this.root);
    this.soon();
  }

  /** All that changed in one frame is measured once. */
  private soon(): void {
    this.frame ||= requestAnimationFrame(() => this.now());
  }

  private now(): void {
    this.frame = 0;
    const places = this.places.has(this.root) ? [this.root] : [...this.places];
    this.places.clear();
    let marked = false;
    for (const pass of this.passes) {
      const due = pass.due(places.flatMap((p) => [...p.querySelectorAll<HTMLElement>(pass.kind.pick)]));
      if (!due.length) continue;
      // a red dot hangs over its button's edge and would be measured as a very long word
      if (!marked) this.root.classList.add('m-fitting');
      marked = true;
      pass.run(due);
    }
    if (marked) this.root.classList.remove('m-fitting');
  }
}
