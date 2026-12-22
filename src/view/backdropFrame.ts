// Where the menu's backdrop puts the board on the screen: the frame (zoom and centre) that has the two
// castles clear of what the old lobby draws over them, or in the part of the screen the new home
// leaves free. Pure: the camera (camera.ts) glides to what these answer.

import { MAP_X0, MAP_X1, type Pt } from './viewConst';

/** A screen rectangle (px): something the menu draws over its backdrop. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How much of a castle the menu's backdrop keeps in frame, out from its tile's centre (view
 *  units): its picture (buildingView.ts BASE_W x BASE_H, standing at TILE_FOOT) with its badge and
 *  shadow, and a little air. */
export const CASTLE_KEEP = { x: 1.05, up: 1.6, down: 0.8 } as const;
/** The share of the screen's height left clear above and below the two castles. */
const FRAME_PAD = 0.05;
/** How far the castles' frame may slide the board sideways (a share of the screen's width), and in
 *  how many steps each way it is tried. */
const SLIDE_MAX = 0.36, SLIDE_STEPS = 18;
/** A castle's on-screen box at a given frame. */
export function castleBox(c: Pt, W: number, H: number, f: { scale: number; x: number; y: number }): Rect {
  const sx = W / 2 + (c.x - f.x) * f.scale, sy = H / 2 + (c.y - f.y) * f.scale;
  return { x: sx - CASTLE_KEEP.x * f.scale, y: sy - CASTLE_KEEP.up * f.scale, w: 2 * CASTLE_KEEP.x * f.scale, h: (CASTLE_KEEP.up + CASTLE_KEEP.down) * f.scale };
}
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The menu's backdrop on a screen lying down (ui-fix B): a frame that has both castles in it, clear
 *  of what the menu draws over them (`avoid`). The cover zoom alone filled the screen with board but
 *  cut a 16:9 frame to the middle of the column, so the lobby of a game about taking the other
 *  castle showed neither. The board is a tall column, so the frame is set by the height: as close
 *  as both castles allow (never closer than `cap`), then, if a button sits on one, a little further
 *  out and/or slid sideways until none does, to where they have the most air round them. Null
 *  upright or on a frame too small to be worth it, where the cover zoom stays. */
export function castleFrame(W: number, H: number, castles: Pt[], avoid: Rect[], cap: number, beside: Rect[] = []): { scale: number; x: number; y: number } | null {
  if (W < H * 1.2 || H < 480 || castles.length < 2) return null;
  let top = Infinity, bot = -Infinity, cx = 0;
  for (const c of castles) {
    top = Math.min(top, c.y - CASTLE_KEEP.up);
    bot = Math.max(bot, c.y + CASTLE_KEEP.down);
    cx += c.x / castles.length;
  }
  const cy = (top + bot) / 2;
  const s0 = Math.min(cap, (H * (1 - 2 * FRAME_PAD)) / (bot - top));
  const clear = (f: { scale: number; x: number; y: number }): boolean =>
    castles.every((c) => {
      const b = castleBox(c, W, H, f);
      return b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H && !avoid.some((r) => overlaps(b, r));
    });
  // sideways room: from each castle to the screen's sides and to any part of the menu level with it
  const room = (f: { scale: number; x: number; y: number }): number => {
    let m = Infinity;
    for (const c of castles) {
      const b = castleBox(c, W, H, f);
      m = Math.min(m, b.x, W - b.x - b.w);
      for (const r of avoid) if (r.y < b.y + b.h && b.y < r.y + r.h) m = Math.min(m, Math.max(r.x - b.x - b.w, b.x - r.x - r.w));
    }
    return m;
  };
  // The lobby's signboard and buttons all down one side (the desktop lobby, D183): the whole board
  // goes in the empty part beside them, not just its two castles. A wide, tall window (a portal's
  // frame, 1805 x 855) had the menu's column level with neither castle, so nothing moved the board
  // and it stood in the middle of the screen, its right half under the menu.
  const side = besideSide(W, beside);
  // the empty part's two edges (screen px), and how far the board's column (MAP_X0..MAP_X1) sits
  // out of it (0 inside) and how much air it has to them (negative when it is wider than the part)
  const lo = side === 'left' ? Math.max(...beside.map((r) => r.x + r.w)) : 0;
  const hi = side === 'right' ? Math.min(...beside.map((r) => r.x)) : W;
  const column = (f: { scale: number; x: number; y: number }): { out: number; air: number } => {
    const l = W / 2 + (MAP_X0 - f.x) * f.scale, r = W / 2 + (MAP_X1 - f.x) * f.scale;
    return { out: Math.round(Math.max(0, lo - l) + Math.max(0, r - hi)), air: Math.min(l - lo, hi - r) };
  };
  for (let s = s0; s >= s0 * 0.6; s *= 0.94) {
    // of the slides that clear, the one with the most air round the castles: in the middle of the
    // empty part of the screen, not hard against the menu at the first offset that cleared it;
    // beside a one-sided lobby first the one with the least of the board out of the empty part,
    // then the most air round the board in it (as much over each side when it is too wide)
    let best: { scale: number; x: number; y: number } | null = null, bestOut = Infinity, bestRoom = -Infinity;
    for (let i = 0; i <= 2 * SLIDE_STEPS; i++) {
      const k = (i - SLIDE_STEPS) * (SLIDE_MAX / SLIDE_STEPS);
      const f = { scale: s, x: cx - (k * W) / s, y: cy };
      if (!clear(f)) continue;
      const col = side ? column(f) : { out: 0, air: Infinity };
      // a hair's preference for the middle, so equal room keeps the board centred
      const r = Math.min(room(f), col.air) - Math.abs(k) * 1e-3;
      if (col.out < bestOut || (col.out === bestOut && r > bestRoom)) {
        best = f;
        bestOut = col.out;
        bestRoom = r;
      }
    }
    if (best) return best;
  }
  // nothing clears the buttons: both castles on screen, the buttons over them
  return { scale: s0, x: cx, y: cy };
}

/** Which side of the screen the lobby's signboard and buttons (`beside`) all stand on, if they all
 *  stand on one: past the screen's middle on that side, with a share of the width to spare. */
export function besideSide(W: number, beside: readonly Rect[]): 'left' | 'right' | null {
  if (beside.length === 0) return null;
  if (beside.every((r) => r.x >= W * 0.4)) return 'right';
  if (beside.every((r) => r.x + r.w <= W * 0.6)) return 'left';
  return null;
}

/** The least of the cover zoom a frame may be to have both castles in it: any smaller and the two are
 *  specks on a table. */
const HOLD_LEAST = 0.8;
/** The backdrop under the new home (D411), whose bars, plaque and button leave the board one part of
 *  the screen, `hold`: both castles in that part where they fit at a size worth looking at, else the
 *  rival's, the one to be taken next, at the top of it with its own field running down under the
 *  plaque. Upright or lying down, on any screen. */
export function holdFrame(W: number, H: number, castles: Pt[], hold: Rect, cap: number): { scale: number; x: number; y: number } {
  const ys = castles.map((c) => c.y), top = Math.min(...ys) - CASTLE_KEEP.up, bot = Math.max(...ys) + CASTLE_KEEP.down;
  const both = hold.h / (bot - top), all = both >= cap * HOLD_LEAST;
  const scale = all ? Math.min(cap, both) : cap;
  const over = castles.reduce((a, c) => (c.y < a.y ? c : a));
  // the middle of both in the middle of the part, or the far castle's box against its top
  const at = all ? { x: castles.reduce((n, c) => n + c.x / castles.length, 0), y: (top + bot) / 2 } : { x: over.x, y: top + hold.h / 2 / scale };
  return { scale, x: at.x - (hold.x + hold.w / 2 - W / 2) / scale, y: at.y - (hold.y + hold.h / 2 - H / 2) / scale };
}
