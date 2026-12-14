// One rising label on the board (effects.ts): its words, or a picture number, on a dark plate.
// The words used to stand on the board bare with a thin see-through outline, and on the snow, on a
// red or blue territory and over a melee they went under (D214): a pale pink "taken" on red ground,
// a yellow "+50" on sand. The plate is the same dark ink on every board, so the label's own colour
// always has the same ground under it.

import { Container, Graphics, Text } from 'pixi.js';
import { Num, NUM_TEXT, type NumOpts } from './digits';
import { Pen, setLabel } from './pen';

/** The words' outline: opaque dark ink, not the 60% black that vanished into a dark board. */
export const FLOAT_INK = 'rgba(16,10,4,0.95)';
/** The plate: dark and mostly opaque, with a faint light rim so it reads on a dark board too. */
export const PLATE_FILL = 'rgba(18,12,6,0.66)';
const PLATE_RIM = 'rgba(255,255,255,0.14)';
/** The plate's margin round the words and its height, in units of the words' height. */
export const PLATE_PAD = 0.14, PLATE_H = 1.28;
/** Plate widths are rounded to this step (view units), so a handful of shared drawings covers
 *  every label the game writes. */
const PLATE_STEP = 0.05;

const plateCtx = (w: number, h: number) =>
  Pen.shared(`ftag|${w.toFixed(2)}|${h.toFixed(2)}`, (p) =>
    p.rrect(-w / 2, -h / 2, w, h, h * 0.36, PLATE_FILL, PLATE_RIM, 0.025),
  );

/** The plate's width for words `w` wide (view units), rounded up to its step. */
export const plateW = (w: number, h: number): number => Math.ceil((w + 2 * PLATE_PAD * h) / PLATE_STEP) * PLATE_STEP;

export class FloatTag extends Container {
  private plate = new Graphics();
  readonly words: Text | Num;
  /** The words' font size step (px) they were last set in; 0 before the first. */
  private px = 0;
  /** The plate's width as last drawn; -1 before the first. */
  private pw = -1;

  private readonly text: string;
  private readonly color: string;
  /** The words' height on the board (view units). */
  private readonly h: number;

  constructor(text: string, color: string, h: number) {
    super();
    this.text = text;
    this.color = color;
    this.h = h;
    this.words = NUM_TEXT.test(text) ? new Num() : new Text();
    this.addChild(this.plate, this.words);
  }

  /** Per frame: a Text is styled again only when the zoom's size step changes, a number is laid out
   *  by Num's own cache, and the plate is redrawn only when the width it needs changes. */
  update(px: number, no: NumOpts): void {
    const w = this.words;
    if (w instanceof Text) {
      if (this.px === px) return;
      this.px = px;
      setLabel(w, this.text, { size: px, color: this.color, weight: 900, stroke: FLOAT_INK });
      w.scale.set(this.h / px);
      this.fit(w.width, this.h);
    } else {
      no.tint = this.color;
      w.set(this.text, no);
      if (this.pw < 0) this.fit(w.width, no.h);
    }
  }

  private fit(w: number, h: number): void {
    const pw = plateW(w, h);
    if (pw === this.pw) return;
    this.pw = pw;
    this.plate.context = plateCtx(pw, h * PLATE_H);
  }
}

