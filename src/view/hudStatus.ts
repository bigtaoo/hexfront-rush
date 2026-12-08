// The status line, just above the bottom bar on the right (online: the link; a stage: the chests
// toward its second star and the par). It sat straight on the board in pale text and was lost over
// snow and sand, so it is on a dark plate; the plate wears a thin gilt rim like the menu's cards
// (index.html .card, art/STYLE.md "Interface art"), and the stage's star is the menu's own painted
// star (art/ui/src/star.png, packed into the atlas), not the font's flat ★ glyph.
//
// IT STANDS CLEAR OF THE ROUND BUTTONS: they are DOM (index.html), 50 px across and 12 px off the
// bottom, so on a landscape phone (320 or 390 px high) they reach above the bar, and the plate sat
// 2 px into the pause button. The plate ends at the bar's right end, where the buttons are, so it is
// always over them when one is showing: the button row's measured top (btnRow.ts) lifts it then.

import { Container, Sprite, Texture, type Text } from 'pixi.js';
import { atlas } from './art';
import { DrawSig } from './drawSig';
import { popScale } from './hudFx';
import { fitWidth, HUD_MIN_PX, label, liveGraphics, setLabel, type LabelOpts } from './pen';
import { COL, UI } from './viewConst';

export interface Status {
  text: string;
  color?: string;
  /** 'good': the line is good news (the chests' star won), drawn in the page's leaf green. */
  tone?: 'good';
  /** The count in the line that pops when it changes (the chests taken). Left out, a line starting
   *  with the star has its first "a/b" read as one. A line with a count is a stage's chest line and
   *  wears the star. */
  count?: number;
}

/** The status line's backing: dark enough that every colour the line comes in reads at 4.5:1 or
 *  better over any board (the lightest board under it is the snow, about #e8eef2). */
export const STATUS_PLATE = 'rgba(20,11,4,0.86)';
/** The plate's gilt rim (the gold of CHROME.frame's middle) and the dark line outside it. */
const RIM = '#c9944e', RIM_OUT = 'rgba(16,8,2,0.85)';
/** A leading star glyph and the space after it: the language files start the chest line with one. */
const STAR_GLYPH = /^\s*★\s*/;
/** The star's height over the line's font size, and the gap after it. */
const STAR_K = 1.2, STAR_GAP_K = 0.3;
/** Air kept between the plate's rim and the round buttons below it, px. */
export const BTN_CLEAR = 4;
/** How far the rim (the gilt and the dark line outside it) stands out of the plate, px. */
export const PLATE_RIM = 2;
/** The plate's lowest bottom edge: this far above the bar, px. */
const BAR_GAP = 6;

/** The colour a status line is drawn in. goalTrack (campaignUi.ts) still says "good" by handing
 *  over COL.rebate's pale green; that is mapped to the leaf green too until it passes tone. */
export function statusColor(s: Status): string {
  return s.tone === 'good' || s.color === COL.rebate ? COL.leaf : s.color || UI.dim;
}
/** The count a status line pops on. */
export function statusCount(s: Status): number | null {
  if (s.count !== undefined) return s.count;
  const m = STAR_GLYPH.test(s.text) ? /(\d+)\s*\/\s*\d+/.exec(s.text) : null;
  return m ? Number(m[1]) : null;
}
/** The line's words with its star glyph taken off (the star is drawn as a picture), and whether it
 *  wears the star: it started with the glyph, or it carries a chest count. */
export function statusWords(s: Status): { words: string; star: boolean } {
  const glyph = STAR_GLYPH.test(s.text);
  return { words: glyph ? s.text.replace(STAR_GLYPH, '') : s.text, star: glyph || s.count !== undefined };
}

/** Where the plate is drawn, screen px (for the tests and the gap readout). */
export type PlateBox = { x: number; y: number; w: number; h: number };

export class StatusPlate {
  readonly root = new Container();
  private plate = liveGraphics();
  /** What the plate was last drawn from: it is redrawn only when it moves or resizes. Its colours
   *  are constants; one that came to depend on the state would have to be added to the signature. */
  private plateSig = new DrawSig();
  private star = new Sprite(Texture.EMPTY);
  private text: Text;
  private last: number | null = null;
  /** The last line's text and count, and its count and words as read from them. */
  private read: { text: string; count: number | undefined; n: number | null; words: string; star: boolean } = { text: '', count: undefined, n: null, words: '', star: false };
  private age = Infinity;
  /** The plate as last drawn, null while there is no line. */
  box: PlateBox | null = null;

  constructor() {
    this.text = label('', { size: HUD_MIN_PX, color: UI.dim, weight: 800, align: 'right' });
    this.star.anchor.set(0.5);
    this.root.addChild(this.plate.g, this.star, this.text);
    this.root.visible = false;
  }

  /** A new match: the count starts where it is, without a pop. */
  reset(): void {
    this.last = null;
    this.age = Infinity;
  }

  /** Draws `st` above the bar whose top is `bt` on a screen `W` wide, clear of the round buttons at
   *  its right end that reach up to `btnsTop` (btnRow.ts; Infinity when none is showing). Hidden
   *  for null. */
  draw(st: Status | null, W: number, bt: number, hudBot: number, btnsTop: number, dt: number, calm: boolean): void {
    if (!st) {
      this.root.visible = false;
      this.box = null;
      this.last = null;
      return;
    }
    this.root.visible = true;
    // the line is handed in on every frame; its count and words are regexes on its text, read again
    // only when the text or the count changes (D199)
    const r = this.read;
    if (st.text !== r.text || st.count !== r.count) {
      r.text = st.text;
      r.count = st.count;
      r.n = statusCount(st);
      const sw = statusWords(st);
      r.words = sw.words;
      r.star = sw.star;
    }
    const n = r.n;
    if (n !== null && this.last !== null && n !== this.last) this.age = 0;
    this.last = n;
    this.age += Math.max(0, dt);
    const { words, star } = r;
    const sfs = Math.max(HUD_MIN_PX, Math.min(W / 40, hudBot * 0.21));
    const padX = sfs * 0.6, ph = sfs * 1.7, x1 = W - 8;
    const sh = star ? sfs * STAR_K : 0, sw = star ? sh * this.starAspect() + sfs * STAR_GAP_K : 0;
    const o: LabelOpts = { size: sfs, color: statusColor(st), weight: 800, align: 'right' };
    setLabel(this.text, words, o);
    fitWidth(this.text, W - 16 - 2 * padX - sw);
    const tw = this.text.width, w = tw + sw + 2 * padX;
    // just above the bar, or above the buttons where they reach higher (the plate's right end, 8 px
    // in, is over them whenever one is showing: they start 10 px in)
    const bottom = Math.min(bt - BAR_GAP, btnsTop - BTN_CLEAR - PLATE_RIM);
    const y = bottom - ph / 2, x0 = x1 - w;
    this.box = { x: x0, y: bottom - ph, w, h: ph };
    if (this.plateSig.start().add(x0).add(y).add(w).add(ph).changed()) {
      const p = this.plate.p.clear();
      // a dark line outside a thin gilt rim, the plate solid inside it so the gold never tints it
      p.rrect(x0 - PLATE_RIM, y - ph / 2 - PLATE_RIM, w + 2 * PLATE_RIM, ph + 2 * PLATE_RIM, ph / 2 + PLATE_RIM, RIM_OUT);
      p.rrect(x0 - 1, y - ph / 2 - 1, w + 2, ph + 2, ph / 2 + 1, RIM);
      p.rrect(x0, y - ph / 2, w, ph, ph / 2, STATUS_PLATE);
    }
    this.text.position.set(x1 - padX, y);
    this.star.visible = star;
    if (star) {
      this.star.texture = this.starTex();
      this.star.scale.set(sh / Math.max(1, this.star.texture.height));
      this.star.position.set(x0 + padX + (sw - sfs * STAR_GAP_K) / 2, y);
    }
    if (!calm) {
      const k = popScale(this.age, 0.22);
      this.text.scale.set(this.text.scale.x * k);
      if (star) this.star.scale.set(this.star.scale.x * k);
    }
  }

  /** The painted star; fetched again while the atlas has not given it yet (EMPTY until then). */
  private starTex(): Texture {
    const t = this.star.texture;
    return t !== Texture.EMPTY && t.width > 1 ? t : atlas.tex('star');
  }
  private starAspect(): number {
    const t = this.starTex();
    return t.height > 1 ? t.width / t.height : 1;
  }
}
