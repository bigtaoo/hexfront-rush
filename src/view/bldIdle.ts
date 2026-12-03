// The buildings' idle life (D143). The board's buildings were still pictures: a castle, a mine and a
// barracks only ever moved when they were hit. Here they get three small things, all drawn from the
// state the sim already keeps -- nothing new in src/sim, nothing that reaches a hash:
//
//   flags     every flag in a picture flutters, by bending a few columns of a mesh over the picture
//             (no new atlas frames: the atlas has 60 px of height left)
//   a payout  a castle or a mine gives a small upward hop the tick it pays, and a few coin-lights
//             jump out of the mine's cart (or the castle's coin)
//   a troop   a barracks crouches over the last half second of training and pushes the troop out
//             (and stands back up, slowly, if the team is at its cap and the troop has to wait)
//   a shot    a tower settles a little as it looses a bolt
//
// The hops are read off the building's own timers (timer, spawnT, cd), so a paused game -- whose
// tick and alpha stand still -- holds them where they are, and nothing piles up. The flags run on
// Frame.time, which only advances with dt, so they stop with the pause too. All of it is small on
// purpose: a few percent of a picture's height, and a flag's tip moves a tenth of the flag.

import { Mesh, MeshGeometry, type Texture } from 'pixi.js';
import { smoothstep } from './ease';

/** A flag in a building picture, in that frame's texture pixels: the pole it hangs off (x), how
 *  far out its tip goes (x), and the rows the cloth spans next to the pole. Measured off the atlas
 *  (both sides' frames, which differ by a pixel; the box takes the union). Every flag in the cast is
 *  a pennant flying right, so one shape fits all of them. */
export interface FlagBox {
  pole: number;
  tip: number;
  top: number;
  bot: number;
}

/** The flags by picture (the frame name without its side). The wooden hut and the timber hall
 *  (barracks1, barracks2) fly none. */
export const FLAGS: Readonly<Record<string, readonly FlagBox[]>> = {
  base: [{ pole: 109, tip: 146, top: 12, bot: 41 }],
  barracks3: [{ pole: 41, tip: 79, top: 14, bot: 46 }, { pole: 190, tip: 229, top: 44, bot: 76 }],
  barracks4: [{ pole: 104, tip: 140, top: 12, bot: 40 }],
  mine: [{ pole: 107, tip: 144, top: 12, bot: 42 }],
  tower: [{ pole: 59, tip: 86, top: 11, bot: 33 }],
};

/** How the cloth moves. The margin is the band of (transparent) picture around a flag that takes
 *  up the bend, in texture pixels; it must stay clear of the roof under the flag (bldIdle.test.ts). */
export const FLAG = {
  /** The tip's swing, as a share of the flag's height at the pole. */
  amp: 0.11,
  /** Waves a second, and how much of a wave the cloth shows from pole to tip. */
  hz: 1.1,
  waves: 0.8,
  /** The swing breathes between (1 - gust) and 1 over this many seconds: wind, not a motor. */
  gust: 0.3,
  gustS: 7,
  margin: 5,
  /** Columns the cloth is cut into: the wave is piecewise straight between them. */
  cols: 5,
} as const;

/** How far `x` is out along a flag, 0 at the pole and 1 at the tip and past it (bent harder
 *  toward the tip: the cloth near the pole is held by it). */
export function flagReach(fl: FlagBox, x: number): number {
  const s = (x - fl.pole) / (fl.tip - fl.pole);
  return s <= 0 ? 0 : s >= 1 ? 1 : s ** 1.5;
}

/** How much of the bend a row takes: all of it across the cloth, none past the margin. */
export function flagRows(fl: FlagBox, y: number): number {
  const m = FLAG.margin;
  if (y <= fl.top - m || y >= fl.bot + m) return 0;
  if (y < fl.top) return (y - (fl.top - m)) / m;
  if (y > fl.bot) return ((fl.bot + m) - y) / m;
  return 1;
}

/** How far a point of the picture moves down (texture pixels; negative: up) at time `t`, with
 *  `phase` the building's own offset so two flags never wave in step. Zero on the pole and on the
 *  rest of the picture, and never more than FLAG.amp of the flag's height. */
export function flagDy(flags: readonly FlagBox[], x: number, y: number, t: number, phase: number): number {
  let dy = 0;
  for (const fl of flags) {
    const r = flagRows(fl, y);
    if (r === 0) continue;
    const s = x >= fl.tip + FLAG.margin ? 0 : x > fl.tip ? (fl.tip + FLAG.margin - x) / FLAG.margin : flagReach(fl, x);
    if (s === 0) continue;
    const len = fl.tip - fl.pole;
    const gust = 1 - FLAG.gust * (0.5 + 0.5 * Math.sin((t / FLAG.gustS) * Math.PI * 2 + phase * 1.7));
    const w = Math.sin((t * FLAG.hz + phase) * Math.PI * 2 - ((x - fl.pole) / len) * FLAG.waves * Math.PI * 2);
    dy += FLAG.amp * (fl.bot - fl.top) * gust * r * s * w;
  }
  return dy;
}

/** The sorted, distinct cut lines of a picture `size` wide (or high) with these extra lines. */
function cuts(size: number, extra: number[]): number[] {
  const out = [...new Set([0, size, ...extra.map((v) => Math.max(0, Math.min(size, v)))])];
  return out.sort((a, b) => a - b);
}

/** The flags of a picture, by its texture's frame name ('mine_blue' -> mine's), or none. */
export function flagsOf(label: string | undefined): readonly FlagBox[] {
  return FLAGS[(label ?? '').replace(/_(blue|red)$/, '')] ?? [];
}

/**
 * A picture drawn as a mesh whose cloth can move: a grid over the whole frame, cut finely only
 * across the flags (so a castle is ~100 vertices, not a pixel grid). Drawn bottom-centre on (0, 0)
 * in texture pixels, as artSprite's anchor (0.5, 1) does; scale it like the sprite it replaces.
 */
export class FlagPicture {
  readonly geometry: MeshGeometry;
  private rest: Float32Array;
  private t = NaN;
  constructor(
    readonly texture: Texture,
    readonly flags: readonly FlagBox[],
  ) {
    const W = texture.width, H = texture.height, m = FLAG.margin;
    const xs = cuts(W, flags.flatMap((f) => [f.pole, ...Array.from({ length: FLAG.cols }, (_, i) => f.pole + ((f.tip - f.pole) * (i + 1)) / FLAG.cols), f.tip + m]));
    const ys = cuts(H, flags.flatMap((f) => [f.top - m, f.top, f.bot, f.bot + m]));
    const nx = xs.length, ny = ys.length;
    const pos = new Float32Array(nx * ny * 2), uv = new Float32Array(nx * ny * 2);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 2;
        pos[k] = xs[i]! - W / 2;
        pos[k + 1] = ys[j]! - H;
        uv[k] = xs[i]! / W;
        uv[k + 1] = ys[j]! / H;
      }
    }
    const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
    let n = 0;
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        idx.set([a, b, d, a, d, c], n);
        n += 6;
      }
    }
    this.rest = pos.slice();
    this.geometry = new MeshGeometry({ positions: pos, uvs: uv, indices: idx });
    // batched with the sprites around it, past the 100 vertices Pixi batches on its own
    this.geometry.batchMode = 'batch';
  }

  /** A mesh of this picture (the body, or the hit flash over it: both share the one geometry). */
  mesh(): Mesh {
    return new Mesh({ geometry: this.geometry, texture: this.texture });
  }

  /** Bend the flags to time `t` (seconds); `on` false lays them at rest. Writes nothing when
   *  nothing moved: the same `t` (a paused game), or a flag already at rest. */
  set(t: number, phase: number, on: boolean): void {
    const tt = on ? t : NaN;
    if (tt === this.t || (Number.isNaN(tt) && Number.isNaN(this.t))) return;
    this.t = tt;
    const pos = this.geometry.positions, rest = this.rest, W = this.texture.width, H = this.texture.height;
    for (let k = 0; k < pos.length; k += 2) {
      pos[k + 1] = on ? rest[k + 1]! + flagDy(this.flags, rest[k]! + W / 2, rest[k + 1]! + H, t, phase) : rest[k + 1]!;
    }
    this.geometry.getBuffer('aPosition').update();
  }
}

// ---------- the hops ----------

/** A damped bounce `t` seconds after a kick: `a` at the first crest, gone after ~4 decay times. */
export function kick(t: number, a: number, period: number, decay: number): number {
  if (t < 0 || t > decay * 6) return 0;
  return a * Math.sin((t / period) * Math.PI * 2) * Math.exp(-t / decay);
}

/** How the hops are sized: a share of the picture's height (positive: taller). */
export const HOP = {
  /** A mine pays: the strongest of them, a mine is small and pays every 5 s. */
  mine: 0.05,
  /** The castle pays every 3 s and is the largest thing on the board: a nod, not a jump. */
  base: 0.02,
  /** A barracks' crouch before a troop leaves, the push after, and how long it crouches for. */
  crouch: 0.03,
  push: 0.055,
  crouchS: 0.5,
  /** A tower settles as it shoots. */
  tower: -0.035,
} as const;

/** The stretch of a building's picture (1 + this, upward) `t` s after it paid. */
export const payHop = (type: string, t: number): number => kick(t, type === 'base' ? HOP.base : HOP.mine, 0.32, 0.12);

/** How long a barracks' push and its settle last (s): by then the bounce is under a thousandth. */
export const PUSH_S = 0.9;

/** A barracks: `left` s before the next troop (crouching into it), or `since` s after the last one
 *  (the push and its settle). Either may be null; with both null it stands still. `crouched` is
 *  how much of its crouch it still held as the troop left (below 1 only when the troop waited at
 *  the cap, see heldCrouch), so the push starts where the building stood. */
export function trainHop(left: number | null, since: number | null, crouched = 1): number {
  if (since !== null && since >= 0 && since < PUSH_S) {
    const w = (since / 0.3) * Math.PI * 2, e = Math.exp(-since / 0.13);
    return e * (-HOP.crouch * crouched * Math.cos(w) + HOP.push * Math.sin(w));
  }
  if (left !== null && left >= 0 && left < HOP.crouchS) {
    const k = 1 - left / HOP.crouchS;
    return -HOP.crouch * smoothstep(k);
  }
  return 0;
}

/** How long a barracks takes to stand up out of its crouch when the troop is due but the team is
 *  at its cap and none comes (spawnT stands at 0): it must not sit squashed, nor snap up. */
export const RELAX_S = 0.4;

/** How much of its crouch a barracks still holds `waited` s after its troop was due and did not
 *  come: all of it at once, none after RELAX_S. */
export function heldCrouch(waited: number): number {
  if (waited <= 0) return 1;
  if (waited >= RELAX_S) return 0;
  const k = waited / RELAX_S;
  return 1 - smoothstep(k);
}

/** A tower `t` s after it shot. */
export const shotHop = (t: number): number => kick(t, HOP.tower, 0.24, 0.07);

/** Where the coins of a payout jump from, as a share of the picture (x from its left, y from its
 *  top): the mine's cart of gold at its door. The castle has none of its own and uses its coin. */
export const PAY_SPOT: Readonly<Record<string, { u: number; v: number }>> = { mine: { u: 0.4, v: 0.79 } };
