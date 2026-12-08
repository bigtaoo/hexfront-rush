// The low stone walls round the tiles with a building on them (split out of buildingView.ts, one
// class to a file): built ground reads as a walled yard, an offer's tile stays open.

import { Graphics } from 'pixi.js';
import type { Engine } from '../sim/engine';
import type { Camera } from './camera';
import { LOOK_B } from './lookB';
import { Pen } from './pen';
import { SQUASH } from './viewConst';

/** Low stone walls along every edge of a tile with a building on it (an edge two such tiles share
 *  is drawn once): built ground reads as a walled yard, an offer's tile stays open. */
export class WallLayer {
  readonly g = new Graphics();
  private p = new Pen(this.g.context);
  /** The built tiles the walls were drawn for, and how many: compared in place every frame.
   *  The joined string this used to be was an allocation per frame, for all the frames where
   *  nothing was built at all. */
  private built: number[] = [];
  private builtN = -1;
  /** Per tile, each side's neighbour (-1 on the map's rim) and the side's two corners. */
  private sides: { j: number; ax: number; ay: number; bx: number; by: number }[][] = [];

  build(eng: Engine, cam: Camera): void {
    this.builtN = -1;
    this.p.clear();
    const R = 0.97;
    this.sides = eng.tiles.map((t) => {
      const v = cam.tv[t.i]!;
      const out: { j: number; ax: number; ay: number; bx: number; by: number }[] = [];
      for (let k = 0; k < 6; k++) {
        // pointy-top hex: side k faces 60k degrees, between the corners at 60k -/+ 30; flat-top,
        // on a board lying down (D186), a twelfth of a turn on
        const ang = ((60 * k + (cam.turned ? 30 : 0)) * Math.PI) / 180;
        const mx = v.x + Math.cos(ang) * 1.732, my = v.y + Math.sin(ang) * 1.732 * SQUASH;
        const j = t.nb.find((nb) => {
          const w = cam.tv[nb]!;
          return Math.abs(w.x - mx) < 0.1 && Math.abs(w.y - my) < 0.1;
        }) ?? -1;
        const a0 = ang - Math.PI / 6, a1 = ang + Math.PI / 6;
        out.push({ j, ax: v.x + Math.cos(a0) * R, ay: v.y + Math.sin(a0) * R * SQUASH,
                   bx: v.x + Math.cos(a1) * R, by: v.y + Math.sin(a1) * R * SQUASH });
      }
      return out;
    });
  }

  update(eng: Engine): void {
    // indexed loops: this runs every frame, and for the first twenty-odd seconds of a match it runs
    // as baseline code, where `for...of` made an iterator result per tile per frame (D200)
    let n = 0, same = this.builtN >= 0;
    const tiles = eng.tiles;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]!;
      if (!t.bld) continue;
      if (same && this.built[n] !== t.i) same = false;
      this.built[n++] = t.i;
    }
    if (same && n === this.builtN) return;
    this.builtN = n;
    const segs: number[][] = [];
    for (const t of eng.tiles) {
      if (!t.bld) continue;
      for (const s of this.sides[t.i] ?? []) {
        // Nothing at all on an edge two built tiles share. This used to draw it once (from the
        // higher index of the pair), which walls each tile off inside its own box; the reference
        // (D:/new/ref IMG_3660) walls the PERIMETER of the whole built block and leaves its
        // interior edges bare, so a group of buildings reads as one walled compound. D113.
        if (s.j >= 0 && eng.tiles[s.j]!.bld) continue;
        segs.push([s.ax, s.ay, s.bx, s.by]);
      }
    }
    const p = this.p.clear();
    if (LOOK_B) {
      // lookB: a stone kerb around the built block, standing on the ground it encloses.
      // The kerb is right and it is measured: the reference's build plot (D:/new/ref, IMG_3660) is
      // edged with exactly this -- a near-black outline (34,34,34), a grey face (133,131,128) and a
      // lit top (181..197) -- and it is the strongest piece of structure anywhere on its board.
      //
      // AND THERE IS NO PAVING UNDER IT. Two earlier cuts argued about what colour the paved yard
      // should be -- (236,227,207) at half alpha, then mid grey at 0.46 -- and neither asked
      // whether the reference has one. Zoomed in on IMG_3660 it does not: the ground inside the
      // walls is the plain territory colour, the same red as outside, with the hex grid still
      // running through it. The wash cost two things. It is where our board's near-grey pixels came
      // from -- 4.6% of the board under saturation 0.25 against the reference's 2.5%, and the
      // reference's own forest board has essentially nothing desaturated on it (its 5th percentile
      // of saturation is 0.46) -- and it is a second lid over the one area of ground the player
      // cares most about. What makes the plot a place is the wall, not a stain under it. D113.
      const HB = 0.07;
      for (const s of segs) p.line([s[0]!, s[1]! + HB * 0.5, s[2]!, s[3]! + HB * 0.5], 'rgba(34,34,34,0.9)', 0.22, 'round');
      for (const s of segs) p.line([s[0]!, s[1]! + HB, s[2]!, s[3]! + HB], '#858380', 0.15, 'round');
      for (const s of segs) p.line([s[0]!, s[1]!, s[2]!, s[3]!], '#c5c5c2', 0.13, 'round');
      return;
    }
    const H = 0.06;
    // outline, then the wall's face, then its top, each over all walls so the joins run on
    for (const s of segs) p.line([s[0]!, s[1]! + H * 0.5, s[2]!, s[3]! + H * 0.5], 'rgba(52,44,34,0.85)', 0.19, 'round');
    for (const s of segs) p.line([s[0]!, s[1]! + H, s[2]!, s[3]! + H], '#837d71', 0.12, 'round');
    for (const s of segs) p.line([s[0]!, s[1]!, s[2]!, s[3]!], '#cdc7b8', 0.11, 'round');
  }
}
