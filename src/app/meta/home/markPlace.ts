// Where a guide's words go beside the thing they point at: on the side away from the screen's edge the
// thing sits on, whole on the screen whatever the language made of them.

/** Screen px within the host. */
export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type MarkSide = 'above' | 'below' | 'left' | 'right';
export interface MarkPlace {
  /** Which side of the thing the words are on. */
  side: MarkSide;
  x: number;
  y: number;
  /** Where along the words' edge the arrow stands, so that it points at the thing's middle. */
  tip: number;
  /** How much further off than usual the words stand, to be clear of what is to stay in sight: the
   *  arrow has a stem as long. */
  far: number;
}

/** Between the thing and the words: the ring and the arrow. */
export const GAP = 14;
/** The words keep this far from the screen's edge. */
export const EDGE = 8;
/** The arrow keeps this far from the words' corners. */
const CORNER = 18;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(Math.max(lo, hi), v));

/** `keep`: what stays in sight (the screen's main button, D596, and the line over it, D713): words
 *  above the thing go over it instead of on to it, as far up as there is room. */
export function markPlace(t: Spot, say: { w: number; h: number }, W: number, H: number, keep: readonly Spot[] = []): MarkPlace {
  const mx = t.x + t.w / 2, my = t.y + t.h / 2;
  // the room on each side, and how near the thing is to the edge across from it
  const sides: Array<{ side: MarkSide; room: number; need: number; edge: number }> = [
    { side: 'above', room: t.y, need: say.h, edge: H - t.y - t.h },
    { side: 'left', room: t.x, need: say.w, edge: W - t.x - t.w },
    { side: 'right', room: W - t.x - t.w, need: say.w, edge: t.x },
    { side: 'below', room: H - t.y - t.h, need: say.h, edge: t.y },
  ];
  const fits = sides.filter((s) => s.room >= s.need + GAP + EDGE);
  const { side } = fits.length
    ? fits.reduce((a, b) => (b.edge < a.edge ? b : a))
    : sides.reduce((a, b) => (b.room - b.need > a.room - a.need ? b : a));
  const flat = side === 'above' || side === 'below';
  const x = clamp(flat ? mx - say.w / 2 : side === 'left' ? t.x - GAP - say.w : t.x + t.w + GAP, EDGE, W - EDGE - say.w);
  const y0 = clamp(!flat ? my - say.h / 2 : side === 'above' ? t.y - GAP - say.h : t.y + t.h + GAP, EDGE, H - EDGE - say.h);
  let y = y0;
  if (side === 'above') {
    for (const k of [...keep].sort((a, b) => b.y - a.y)) {
      const over = x < k.x + k.w && x + say.w > k.x && y < k.y + k.h && y + say.h > k.y, up = k.y - EDGE - say.h;
      if (over && up >= EDGE) y = up;
    }
  }
  return { side, x, y, far: y0 - y, tip: flat ? clamp(mx - x, CORNER, say.w - CORNER) : clamp(my - y, CORNER, say.h - CORNER) };
}
