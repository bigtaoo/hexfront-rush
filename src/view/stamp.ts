// The offers' stamps (offers.ts) and the HUD's marks in the same hand (hud.ts, hudTop.ts): a flat
// cream symbol with a dark ink rim, one per kind of offer. Stamp draws them on a pen; glyphCtx keeps
// one shared context per symbol.

import { LOOK_B } from './lookB';
import { Pen } from './pen';

/** The stamp's two colours: a light cream face and a dark brown ink rim. The glyph lies straight on
 *  the ground now, not on a plaque, so the rim carries it: dark enough to hold against any board. */
const FACE = LOOK_B ? '#f7ecd6' : '#fffaf0', INK = LOOK_B ? '#5a442e' : '#2b2118';
/** Ink rim width around a filled shape, and the extra width under a stroked one. */
const RIM = 0.07, RIM2 = 0.12;
/** The stamp's own hairline: at a phone's zoom RIM round every limb ate the cream (D124). */
const GLYPH_RIM = 0.05;

/** The symbols, drawn on one pen in unit space (about 0.85 across). */
export class Stamp {
  constructor(private readonly p: Pen) {}

  /** A stroked path with an ink rim: drawn twice, wide in ink, then narrower in cream. */
  private inked(w: number, path: () => void): void {
    const p = this.p;
    path();
    p.stroke(INK, w + RIM2, 'round');
    path();
    p.stroke(FACE, w, 'round');
  }

  barracks(tier: number): void {
    const p = this.p;
    // a HORNED helmet, and above all ONE SOLID CREAM MASS: in the reference the dark is a hairline
    // round the outside and two short lines inside it, never a frame round every limb. Our old mark
    // was a bare dome, 0.228 of a cell pitch across against the reference's 0.420, with a 2 px crest
    // post on top that at a phone's zoom could only read as height (DECISIONS.md D124).
    //
    // THE HORNS GO UP, NOT OUT (D134). The first cut of the mass hung them off the helmet's SIDES --
    // roots at x 0.185, tips at 0.385 and no higher than the dome's own crown -- so the widest, most
    // contrasted thing in the mark was a pair of wings and the dome was the gap between them: at the
    // 26 px the glyph is actually drawn at (GLYPH_K over a 38 px hex) it read as a bull's skull.
    // What makes a helmet a helmet is the DOME, so the dome is now the mark: it carries the full
    // half-width, its crown is the top of the shape, and the horns are two short tapering wedges
    // rooted on its shoulders that sweep out and up to tips level with the crown. The old pair was
    // 0.20 wide at the root and 0.31 long; these are 0.155 at the root and 0.24 long -- thicker in
    // proportion, so they survive the rim at 26 px, and short enough that the eye reads the dome first.
    //
    // THE CARD'S LEVEL IS SPIKES ON THE CROWN (D342): none on a 50 card, one on a 100, three on a
    // 200. It was 1-3 pips under the dome, 0.05 across -- under 2 px at a phone's zoom, and the
    // folded price's coin sat on them -- so with the number folded (D311) nothing said which helmet
    // was which. Spikes stand above the mark, where nothing else is drawn, and the three cards
    // differ in SHAPE (bare / one / a crown of three), not in a count the eye has to make at 26 px.
    // They are drawn first, so the dome's own fill covers their roots and the mark stays one mass.
    if (tier >= 2) this.spike(0, -0.55, 0.12);
    if (tier >= 3) {
      this.spike(-0.15, -0.48, 0.1);
      this.spike(0.15, -0.48, 0.1);
    }
    p.g.beginPath();
    p.g.moveTo(-0.25, 0.155);
    p.g.lineTo(-0.245, -0.04);
    p.g.quadraticCurveTo(-0.345, -0.135, -0.42, -0.345);   // left horn, outer edge up to the tip
    p.g.quadraticCurveTo(-0.305, -0.305, -0.2, -0.195);    // and back down its inner edge to the dome
    p.g.quadraticCurveTo(-0.155, -0.335, 0, -0.335);       // the dome: wide, and the top of the mark
    p.g.quadraticCurveTo(0.155, -0.335, 0.2, -0.195);
    p.g.quadraticCurveTo(0.305, -0.305, 0.42, -0.345);
    p.g.quadraticCurveTo(0.345, -0.135, 0.245, -0.04);
    p.g.lineTo(0.25, 0.155);
    p.g.lineTo(0.115, 0.155);
    p.g.quadraticCurveTo(0.085, 0.025, 0, 0.04);           // the nasal, a shallow dip in the brow
    p.g.quadraticCurveTo(-0.085, 0.025, -0.115, 0.155);
    p.g.closePath();
    p.fill(FACE).stroke(INK, GLYPH_RIM);
    // the two short lines that carry a horn's root on past the outline, so it reads as attached
    p.g.beginPath();
    p.g.moveTo(-0.2, -0.195);
    p.g.quadraticCurveTo(-0.225, -0.115, -0.245, -0.04);
    p.g.moveTo(0.2, -0.195);
    p.g.quadraticCurveTo(0.225, -0.115, 0.245, -0.04);
    p.stroke(INK, GLYPH_RIM, 'round');
  }

  /** One crown spike: a tapering wedge from a root hidden in the dome up to a tip at (x, top), its
   *  half-width `w` at the root. It leans out with x, like the horns. */
  private spike(x: number, top: number, w: number): void {
    const p = this.p, root = -0.22, lean = x * 0.3;
    p.g.beginPath();
    p.g.moveTo(x - w, root);
    p.g.quadraticCurveTo(x - w * 0.7 + lean * 0.5, (root + top) / 2, x + lean, top);
    p.g.quadraticCurveTo(x + w * 0.7 + lean * 0.5, (root + top) / 2, x + w, root);
    p.g.closePath();
    p.fill(FACE).stroke(INK, GLYPH_RIM);
  }

  tower(): void {
    const p = this.p;
    p.poly([-0.24, 0.26, 0.24, 0.26, 0.18, -0.08, -0.18, -0.08], FACE, INK, RIM);
    p.poly([
      -0.34, -0.06, 0.34, -0.06, 0.34, -0.3, 0.2, -0.3, 0.2, -0.2, 0.07, -0.2, 0.07, -0.3,
      -0.07, -0.3, -0.07, -0.2, -0.2, -0.2, -0.2, -0.3, -0.34, -0.3,
    ], FACE, INK, RIM);
    p.rrect(-0.07, 0.08, 0.14, 0.18, 0.06, INK);
    p.rect(-0.03, 0.0, 0.06, 0.1, INK);
  }

  mine(): void {
    const p = this.p;
    // a pickaxe, drawn as TWO SOLID MASSES and not as line art (D134). It used to be two stroked
    // paths of all but the same width -- a straight 0.11 handle under a curved 0.13 head -- and two
    // bars of one weight meeting at a corner is a hammer, not a pick: nothing in the mark said which
    // end was the iron. A pick's whole silhouette is the taper, so the head is now a crescent 0.16
    // thick at its middle and sharpening to blunt tips at both ends, and the haft a wedge hanging
    // straight down from under it. Every other glyph on the board is a filled shape with a hairline
    // round it (tower, barracks, and every mark in the reference); this one was the
    // exception and it was the one that would not read.
    p.g.beginPath();
    p.g.moveTo(-0.4, -0.1);
    p.g.quadraticCurveTo(-0.17, -0.37, 0, -0.37);
    p.g.quadraticCurveTo(0.17, -0.37, 0.4, -0.1);
    p.g.lineTo(0.35, -0.05);                               // a blunt tip: a point dies under the rim
    p.g.quadraticCurveTo(0.17, -0.205, 0.085, -0.21);
    p.g.lineTo(-0.085, -0.21);
    p.g.quadraticCurveTo(-0.17, -0.205, -0.35, -0.05);
    p.g.closePath();
    p.fill(FACE).stroke(INK, GLYPH_RIM);
    p.poly([-0.075, -0.235, 0.075, -0.235, 0.058, 0.3, -0.058, 0.3], FACE, INK, GLYPH_RIM);
    // the collar, where the iron is wedged onto the wood
    p.g.beginPath();
    p.g.moveTo(-0.072, -0.115);
    p.g.lineTo(0.072, -0.115);
    p.stroke(INK, GLYPH_RIM, 'round');
  }

  mystery(): void {
    const p = this.p;
    this.inked(0.13, () => {
      p.g.beginPath();
      p.g.moveTo(-0.17, -0.16);
      p.g.arc(0, -0.16, 0.17, Math.PI, Math.PI * 2.45);
      p.g.lineTo(0.007, 0.09);
    });
    p.circle(0, 0.24, 0.07, FACE, INK, RIM);
  }

  /** A tile with a pennant on it: what the tug bar counts (hud.ts). The same cream stamp with the
   *  same hairline as the offers, so the HUD's marks and the board's read as one set. */
  tile(): void {
    const p = this.p;
    p.poly([-0.36, 0.08, 0, -0.1, 0.36, 0.08, 0.36, 0.2, 0, 0.38, -0.36, 0.2], FACE, INK, GLYPH_RIM);
    p.poly([-0.36, 0.08, 0, 0.26, 0.36, 0.08], null, INK, GLYPH_RIM);
    p.rect(-0.05, -0.42, 0.07, 0.6, FACE, INK, GLYPH_RIM);
    p.poly([0.02, -0.42, 0.34, -0.3, 0.02, -0.17], FACE, INK, GLYPH_RIM);
  }
}

/** The shared context for an offer's symbol, by its key (`mine`, `tower`, `myst`, `helm`, `tile`,
 *  or `bar` and the price tier). */
export function glyphCtx(key: string) {
  return Pen.shared(`glyph|${key}`, (p) => {
    switch (key) {
      case 'mine':
        return new Stamp(p).mine();
      case 'tower':
        return new Stamp(p).tower();
      case 'myst':
        return new Stamp(p).mystery();
      case 'helm':
        return new Stamp(p).barracks(0);
      case 'tile':
        return new Stamp(p).tile();
      default:
        return new Stamp(p).barracks(Number(key.slice(3)) || 1);
    }
  });
}

/** The HUD's small marks, in the offers' own stamp (about 0.85 across at scale 1): a helmet for an
 *  army, a pick, a tower, a tile with a pennant for land held. */
export type HudGlyph = 'helm' | 'mine' | 'tower' | 'tile';
export const hudGlyph = (key: HudGlyph) => glyphCtx(key);
