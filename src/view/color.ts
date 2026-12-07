// The view's colour arithmetic on '#rrggbb' strings, in one place: parse, format, mix, and the
// three moves the ground makes on a colour (value scaled, value added, saturation scaled). These
// lived as private copies in ground.ts (five of them), buildingView.ts and fx.ts, each with its
// own parse (hudTop.ts's hexA too).
//
// Only '#rrggbb' goes in: no '#rgb', no names, no alpha. Every channel that comes out is rounded
// and clamped to 0..255 (NaN counts as 0), so a result is always a valid '#rrggbb' in lower case.
// Plain functions of plain data (ENGINE.md "Classes"); hexNum keeps a cache of its own answers,
// which changes nothing it returns.

/** The three channels of a '#rrggbb' colour, 0..255. */
export function rgbOf(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Three channels back to '#rrggbb': each rounded, then clamped to 0..255. A NaN channel is 0, so
 *  a NaN factor or mix amount gives black (what buildingView's old mix gave) and never '#NaN…'. */
export function hexOf(r: number, g: number, b: number): string {
  const ch = (x: number) =>
    (Number.isNaN(x) ? 0 : Math.max(0, Math.min(255, Math.round(x)))).toString(16).padStart(2, '0');
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

const nums = new Map<string, number>();
/** A '#rrggbb' colour as the 0xrrggbb number Pixi tints take. Cached: a particle effect asks for
 *  one of a handful of colours per particle it spawns. */
export function hexNum(hex: string): number {
  let v = nums.get(hex);
  if (v === undefined) {
    v = Number.parseInt(hex.slice(1), 16);
    nums.set(hex, v);
  }
  return v;
}

/** '#rrggbb' at an alpha, as a CSS 'rgba(r,g,b,a)'. */
export function hexA(hex: string, a: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** `t` of the way from one colour to another, t clamped to 0..1 (0 is `a`, 1 is `b`). */
export function mix(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const x = rgbOf(a), y = rgbOf(b);
  return hexOf(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
}

/** mix() as the 0xrrggbb number a Pixi tint takes, with no string made: a barracks' ring warms
 *  through it every frame of a troop's last breath (D189). The same rounding as mix's. */
export function mixNum(a: string, b: string, t: number): number {
  const k = Number.isNaN(t) ? 0 : Math.max(0, Math.min(1, t));
  const x = hexNum(a), y = hexNum(b);
  let out = 0;
  for (let sh = 16; sh >= 0; sh -= 8) {
    const c0 = (x >> sh) & 255, c1 = (y >> sh) & 255;
    out |= Math.max(0, Math.min(255, Math.round(c0 + (c1 - c0) * k))) << sh;
  }
  return out;
}

/** A colour's value: its brightest channel, 0..1. */
export function val(hex: string): number {
  return Math.max(...rgbOf(hex)) / 255;
}

/** A colour's saturation (HSV's), 0..1; 0 for black. */
export function sat(hex: string): number {
  const c = rgbOf(hex);
  const m = Math.max(...c);
  return m === 0 ? 0 : (m - Math.min(...c)) / m;
}

/** The same colour with every channel scaled by f (1.04 is 4% lighter), clamped. */
export function vUp(hex: string, f: number): string {
  const [r, g, b] = rgbOf(hex);
  return hexOf(r * f, g * f, b * f);
}

/** The same colour, `d` of value brighter, hue and saturation untouched: scaling every channel by
 *  (v + d) / v is what adds value without adding grey. */
export function vAdd(hex: string, d: number): string {
  return vUp(hex, 1 + d / Math.max(val(hex), 1e-6));
}

/** Saturation up by a factor: the max channel stays where it is and the others are pushed away
 *  from it, which is the one move that changes a colour's saturation and nothing else about it. */
export function vSat(hex: string, f: number): string {
  const c = rgbOf(hex);
  const m = Math.max(...c);
  return hexOf(m - (m - c[0]) * f, m - (m - c[1]) * f, m - (m - c[2]) * f);
}
