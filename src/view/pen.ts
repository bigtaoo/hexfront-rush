// A small Canvas2D-like drawing helper over a Pixi 8 GraphicsContext, so the shapes ported from the
// old canvas renderer read the same: circle(x, y, r, fill, stroke, width), rrect, poly, line...
// Colours are CSS strings; an rgba() colour carries its alpha into the fill. `a` multiplies the
// alpha of everything drawn after it is set (the canvas's globalAlpha). A fill may also be a
// gradient across the shape's own box (grad(), built once per set of stops and kept).

import { FillGradient, Graphics, GraphicsContext, Text, type TextStyleOptions } from 'pixi.js';
import { fontStack, fontW, SQUASH } from './viewConst';

export type LineCap = 'butt' | 'round' | 'square';
/** What a shape is filled with: a CSS colour, or a gradient from grad(). */
export type Paint = string | FillGradient;

type Stops = readonly (readonly [number, string])[];
const grads = new Map<string, FillGradient>();
/** The same, by the stops array itself (one per direction): most callers pass a constant
 *  (viewConst.ts CHROME), and spelling its key out on every call cost more than the lookup. A stops
 *  array is never changed after it is first passed in (Stops is readonly): an edited one would keep
 *  its old gradient, so it is frozen as it is taken in, and an edit throws instead of going unseen. */
const gradsOf = { v: new WeakMap<Stops, FillGradient>(), h: new WeakMap<Stops, FillGradient>() };
/** A linear gradient across the box of whatever shape it fills (0..1 of it, so one gradient serves
 *  every size), top to bottom (`dir` 'v') or left to right ('h'). Built once per set of stops: a
 *  gradient is a texture. */
export function grad(stops: Stops, dir: 'v' | 'h' = 'v'): FillGradient {
  const known = gradsOf[dir].get(stops);
  if (known) return known;
  const key = dir + stops.map((s) => `${s[0]}:${s[1]}`).join('|');
  let g = grads.get(key);
  if (!g) {
    g = new FillGradient({
      type: 'linear',
      start: { x: 0, y: 0 },
      end: dir === 'v' ? { x: 0, y: 1 } : { x: 1, y: 0 },
      colorStops: stops.map(([offset, color]) => ({ offset, color })),
      textureSpace: 'local',
    });
    grads.set(key, g);
  }
  for (const s of stops) Object.freeze(s);
  gradsOf[dir].set(Object.freeze(stops), g);
  return g;
}

export class Pen {
  private static readonly ctxs = new Map<string, GraphicsContext>();
  /** A context drawn once and shared by every Graphics that shows it (keyed by what it draws). */
  static shared(key: string, draw: (p: Pen) => void): GraphicsContext {
    let ctx = Pen.ctxs.get(key);
    if (!ctx) {
      ctx = new GraphicsContext();
      draw(new Pen(ctx));
      Pen.ctxs.set(key, ctx);
    }
    return ctx;
  }

  /** Alpha multiplier for what is drawn next. */
  a = 1;
  constructor(readonly g: GraphicsContext) {}

  /** Empties the context -- unless it is empty already: clearing marks it dirty, and Pixi then
   *  rebuilds its geometry on the next render even with nothing in it. A layer cleared every frame
   *  and drawn into only now and then (the effects' second pen, the castle's edge, the banners, the
   *  debug overlay) did that some eight times a frame for nothing (D189). No pen draws with the
   *  context's own transform, so the transform clear() would reset is always the identity. */
  clear(): this {
    if (this.g.instructions.length) this.g.clear();
    this.a = 1;
    return this;
  }
  fill(color: Paint): this {
    if (typeof color !== 'string') this.g.fill(this.a === 1 ? color : { fill: color, alpha: this.a });
    else this.g.fill(this.a === 1 ? color : { color, alpha: this.a });
    return this;
  }
  stroke(color: string, width: number, cap: LineCap = 'butt'): this {
    this.g.stroke({ color, width, alpha: this.a, cap, join: cap === 'round' ? 'round' : 'miter' });
    return this;
  }
  private paint(fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    if (fill) this.fill(fill);
    if (stroke) this.stroke(stroke, lw);
    return this;
  }

  circle(x: number, y: number, r: number, fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    this.g.beginPath();
    this.g.circle(x, y, r);
    return this.paint(fill, stroke, lw);
  }
  ellipse(x: number, y: number, rx: number, ry: number, fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    this.g.beginPath();
    this.g.ellipse(x, y, rx, ry);
    return this.paint(fill, stroke, lw);
  }
  /** An ellipse turned by `rot` radians (a polygon: Pixi's ellipse has no rotation). */
  ellipseRot(x: number, y: number, rx: number, ry: number, rot: number, fill: string): this {
    const pts: number[] = [];
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      pts.push(x + ex * c - ey * s, y + ex * s + ey * c);
    }
    return this.poly(pts, fill);
  }
  rect(x: number, y: number, w: number, h: number, fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    this.g.beginPath();
    this.g.rect(x, y, w, h);
    return this.paint(fill, stroke, lw);
  }
  rrect(x: number, y: number, w: number, h: number, r: number, fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    this.g.beginPath();
    this.g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    return this.paint(fill, stroke, lw);
  }
  /** A closed polygon from flat [x0, y0, x1, y1, ...]. */
  poly(pts: number[], fill?: Paint | null, stroke?: string | null, lw = 0.06): this {
    this.g.beginPath();
    this.g.poly(pts, true);
    return this.paint(fill, stroke, lw);
  }
  /** An open polyline. */
  line(pts: number[], color: string, width: number, cap: LineCap = 'butt'): this {
    this.g.beginPath();
    this.g.moveTo(pts[0]!, pts[1]!);
    for (let i = 2; i < pts.length; i += 2) this.g.lineTo(pts[i]!, pts[i + 1]!);
    return this.stroke(color, width, cap);
  }
  /** An arc's outline. */
  arc(x: number, y: number, r: number, a0: number, a1: number, color: string, width: number, ccw = false): this {
    this.g.beginPath();
    this.g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
    this.g.arc(x, y, r, a0, a1, ccw);
    return this.stroke(color, width);
  }
  /** A filled half disc (a canvas arc from a0 to a1 filled straight across). */
  pie(x: number, y: number, r: number, a0: number, a1: number, fill: string): this {
    this.g.beginPath();
    this.g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
    this.g.arc(x, y, r, a0, a1);
    this.g.closePath();
    return this.fill(fill);
  }
  /** A dashed circle: dash and gap are lengths along the rim. */
  dashedCircle(x: number, y: number, r: number, dash: number, gap: number, color: string, width: number): this {
    const n = Math.max(1, Math.floor((Math.PI * 2 * r) / (dash + gap)));
    const step = (Math.PI * 2) / n, on = step * (dash / (dash + gap));
    this.g.beginPath();
    for (let k = 0; k < n; k++) {
      const a0 = k * step;
      this.g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
      this.g.arc(x, y, r, a0, a0 + on);
    }
    return this.stroke(color, width);
  }
  /** A hex outline path, then painted: pointy-top, or flat-top on a board lying down (D186). */
  hex(x: number, y: number, r: number, fill?: Paint | null, stroke?: string | null, lw = 0.06, flat = false): this {
    return this.poly(hexPts(x, y, r, flat), fill, stroke, lw);
  }
}

/** A hex's corners: pointy-top at 60k - 30 degrees, flat-top (the board turned a quarter) at 60k.
 *  Either way corner k goes clockwise from the right, so k = 1..3 are the lower ones upright and
 *  k = 0..3 lying down. */
const HEX_COS: number[] = [], HEX_SIN: number[] = [], FLAT_COS: number[] = [], FLAT_SIN: number[] = [];
for (let k = 0; k < 6; k++) {
  const a = (Math.PI / 180) * (60 * k - 30), b = (Math.PI / 180) * (60 * k);
  HEX_COS.push(Math.cos(a));
  HEX_SIN.push(Math.sin(a));
  FLAT_COS.push(Math.cos(b));
  FLAT_SIN.push(Math.sin(b));
}
export function hexPts(x: number, y: number, r: number, flat = false): number[] {
  const pts: number[] = [];
  const cs = flat ? FLAT_COS : HEX_COS, sn = flat ? FLAT_SIN : HEX_SIN;
  for (let k = 0; k < 6; k++) pts.push(x + cs[k]! * r, y + sn[k]! * r * SQUASH);
  return pts;
}

/** A Graphics redrawn through a pen (what liveGraphics makes). */
export type Live = { g: Graphics; p: Pen };

/** A Graphics redrawn through a pen: the Graphics owns the context, so destroying it frees both. */
export function liveGraphics(): Live {
  const g = new Graphics();
  return { g, p: new Pen(g.context) };
}

// ---------- text ----------
export interface LabelOpts {
  size: number;
  color: string;
  weight?: number;
  stroke?: string;
  align?: 'left' | 'center' | 'right';
}
export function labelStyle(o: LabelOpts): TextStyleOptions {
  return {
    fontFamily: fontStack(),
    fontSize: o.size,
    fill: o.color,
    fontWeight: fontW(o.weight ?? 800),
    stroke: o.stroke ? { color: o.stroke, width: o.size * 0.22, join: 'round' } : undefined,
    align: o.align ?? 'center',
    padding: Math.ceil(o.size * 0.15),
  };
}
/** A label anchored at its left, centre or right middle (the canvas's textBaseline = middle). */
export function label(text: string, o: LabelOpts): Text {
  const t = new Text({ text, style: labelStyle(o) });
  t.anchor.set(o.align === 'left' ? 0 : o.align === 'right' ? 1 : 0.5, 0.5);
  return t;
}
/** A text pinned to a spot shrinks to the room it has, rather than running off the thing it sits
 *  on: the clock's two side notes sit a fixed step from the middle, and a card's troop name has
 *  only the card's right half (18 characters of Portuguese ran past both).  */
export function fitWidth(t: Text, room: number): void {
  t.scale.set(1);
  if (room > 0 && t.width > room) t.scale.set(Math.max(0.45, room / t.width));
}
/** The smallest type the match HUD draws, px (ui-fix B): on a 360x640 phone anything smaller is
 *  guessed at rather than read. */
export const HUD_MIN_PX = 12;
/** fitWidth with a floor: shrinks `t` to `room` only as far as `min` px of type. False (and the
 *  label at full size) when it cannot fit that large: the caller hides it or says it shorter. */
export function fitAtLeast(t: Text, room: number, min = HUD_MIN_PX): boolean {
  t.scale.set(1);
  if (!(room > 0)) return false;
  if (t.width <= room) return true;
  const k = room / t.width, size = Number(t.style.fontSize) || 0;
  if (size * k < min - 1e-6) return false;
  t.scale.set(k);
  return true;
}
/** What a label was last styled with (setLabel): the size to a hundredth of a px, the rest as given. */
type Styled = { size: number; color: string; weight: number; stroke: string; align: string };
/** Restyle a label only when something changed (Pixi re-rasterises a Text on every style write).
 *  Compared field by field: the HUD calls this for a dozen labels a frame, and a key string built
 *  for each was garbage every frame. */
export function setLabel(t: Text, text: string, o: LabelOpts): void {
  const tt = t as Text & { _ls?: Styled };
  const size = Math.round(o.size * 100), weight = o.weight ?? 800, stroke = o.stroke ?? '', align = o.align ?? 'center';
  const was = tt._ls;
  if (!was || was.size !== size || was.color !== o.color || was.weight !== weight || was.stroke !== stroke || was.align !== align) {
    tt._ls = { size, color: o.color, weight, stroke, align };
    t.style = labelStyle(o);
    t.anchor.set(o.align === 'left' ? 0 : o.align === 'right' ? 1 : 0.5, 0.5);
  }
  if (t.text !== text) t.text = text;
}
