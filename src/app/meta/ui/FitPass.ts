// One kind of word fitted, all of a screen's at once (D679). A size is tried by writing it and asking
// how wide the words came out, and asking makes the browser lay the page out: one word after the other
// is a layout for every word and every step. Here all that are still too wide take a step together, so
// a pass is as many layouts as its longest word needs steps. The sizes are dom.ts's own (fitFont).

import { fitFloor } from '../../dom';

export interface FitKind {
  /** What it is asked about. */
  readonly pick: string;
  /** The words of one: what the size is written on. */
  parts(e: HTMLElement): readonly HTMLElement[];
  /** Whether they go in as they are. Only reads: nothing may be written between two of these. */
  fits(e: HTMLElement): boolean;
  /** The size where the style sheet has none to tell. */
  readonly size: number;
  /** Measured on one line, whatever the words do later. */
  readonly oneLine?: boolean;
  /** Ends in dots where the smallest size is still too wide. */
  readonly cuts?: boolean;
}

interface Word {
  readonly e: HTMLElement;
  readonly parts: readonly HTMLElement[];
  /** The style sheet's size, and the one it has now. */
  full: number;
  fs: number;
  fits: boolean;
}

const CUT = 'm-cut';

export class FitPass {
  /** What a word that went in at its full size looked like then: the same again is not measured. One
   *  that had to be made smaller is never in here, as the room it lacks may have come. */
  private was = new WeakMap<HTMLElement, string>();

  constructor(readonly kind: FitKind) {}

  /** The room or the letters are others: all is to be measured again. */
  forget(): void {
    this.was = new WeakMap();
  }

  /** Those of `all` that have to be measured. Only reads. */
  due(all: Iterable<HTMLElement>): HTMLElement[] {
    const due: HTMLElement[] = [];
    for (const e of all) {
      if (!e.getClientRects().length) this.was.delete(e); // not on the screen: when it is again
      else if (this.was.get(e) !== FitPass.look(e)) due.push(e);
    }
    return due;
  }

  run(due: readonly HTMLElement[]): void {
    if (!due.length) return;
    const { kind } = this;
    const words = due.map((e): Word => ({ e, parts: kind.parts(e), full: 0, fs: 0, fits: true })).filter((w) => w.parts.length);
    for (const { e, parts } of words) {
      for (const p of parts) p.style.removeProperty('font-size');
      if (kind.cuts) e.classList.remove(CUT);
      if (kind.oneLine) e.style.whiteSpace = 'nowrap';
    }
    for (const w of words) {
      w.full = w.fs = parseFloat(getComputedStyle(w.parts[0]!).fontSize) || kind.size;
      w.fits = kind.fits(w.e);
      if (w.fits) this.was.set(w.e, FitPass.look(w.e));
      else this.was.delete(w.e);
    }
    const more = (w: Word): boolean => !w.fits && w.fs > fitFloor(w.full);
    for (let wide = words.filter(more); wide.length; wide = wide.filter(more)) {
      for (const w of wide) {
        w.fs = Math.max(fitFloor(w.full), w.fs - 1);
        for (const p of w.parts) p.style.fontSize = `${w.fs}px`;
      }
      for (const w of wide) w.fits = kind.fits(w.e);
    }
    for (const { e, fits } of words) {
      if (kind.oneLine) e.style.removeProperty('white-space');
      if (kind.cuts && !fits) e.classList.add(CUT);
    }
  }

  private static look(e: HTMLElement): string {
    return `${e.clientWidth}|${e.childElementCount}|${e.className}|${e.textContent}`;
  }
}
