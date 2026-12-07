// The ground: every tile's side and top, in the theme's shades or its owner's team colour, the
// team-coloured line along each territory's border and each castle guard's dashed home circle.
// One Graphics per tile over a shared context per look, in its own render group: a frame with no
// change costs nothing, and a tile that changes hands swaps its context and redraws the borders.
// Tiles go in view-y order (a lower row's top covers the side of the row above).
//
// What each tile looks like -- its colours, the team colours, the ground's patches and the shared
// context per look -- is groundLook.ts; this file only places and swaps the drawings.

import { Container, Graphics } from 'pixi.js';
import type { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { baseTile } from '../sim/map';
import { GUARD, TEAMS } from '../sim/rules';
import type { Camera } from './camera';
import { GroundLook, TEAM_LINE } from './groundLook';
import { Pen } from './pen';
import { LOOK_B } from './lookB';
import { SQUASH, type Pt } from './viewConst';

/** The backdrop around the map, for the renderer's clear colour (groundLook.ts). */
export { groundBg } from './groundLook';

/** Border width and how far inside its tile a team's border line runs, view units. The reference
 *  draws the front as a bright, nearly pure line sitting on the edge itself -- the one fully
 *  saturated mark on the board. Ours was a dark line tucked well inside the tile, which reads as a
 *  seam between two fills rather than as a front between two countries. 0.10 is the reference's
 *  own width (11 px against a tile radius of 117); 0.16, where this started, drew a front thicker
 *  than the reference's and started to eat the corner tiles. */
const LINE_W = 0.1;
/** How fast a guard's leash ring comes up and goes away, in alpha per second.
 *
 *  THE RING IS NOT ON ALL MATCH ANY MORE. Two of these, 2.8 tiles in radius, are 632 device px
 *  across on an 840 px canvas -- the longest lines in the picture, drawn over half the board from
 *  the first frame to the last, where the reference (D:/new/ref) has no such ring at all. D97 cut
 *  them to a sixth of an alpha and kept them, "because it is the only drawing of where a castle
 *  guard will walk back to", and that reason is sound but it is not a reason to draw them while
 *  nothing is happening: the leash only tells the player anything at the moment a guard is
 *  chasing somebody, and that is the one moment the sim already knows about (guard.ts sets
 *  `aim` to the intruder it found inside leash + range). So each team's ring is its own Graphics
 *  and comes up only then. In goes fast enough to be there before the chase reads as a chase, out
 *  is slow enough not to blink when the guard loses its target for a tick. D112. */
const RING_IN = 4, RING_OUT = 1.2;
const LINE_IN = LOOK_B ? 0.95 : 0.91;

export class GroundLayer {
  readonly root = new Container({ isRenderGroup: true });
  private tiles: Graphics[] = [];
  private borders = new Graphics();
  private borderPen = new Pen(this.borders.context);
  /** The guard leashes, one Graphics per team: each shows only while its own guard is chasing. */
  private rings: { g: Graphics; team: number; on: number }[] = [];
  private owner = new Int8Array(0);
  /** What each tile looks like for its owner, and the skin it is painted in. */
  private look = new GroundLook();
  /** Per tile, its neighbours' tile indexes and the shared edge's two corners (view units). */
  private edges: { j: number; a: Pt; b: Pt }[][] = [];

  /** New match or new side: one Graphics per tile, in view-y order. */
  build(eng: Engine, cam: Camera): void {
    for (const g of this.tiles) g.destroy();
    for (const r of this.rings) r.g.destroy();
    this.root.removeChildren();
    const order = eng.tiles.map((t) => t.i).sort((a, b) => cam.tv[a]!.y - cam.tv[b]!.y || a - b);
    this.tiles = new Array<Graphics>(eng.tiles.length);
    this.owner = new Int8Array(eng.tiles.length).fill(-2);
    this.look.build(eng, cam.turned);
    for (const i of order) {
      const v = cam.tv[i]!;
      const g = new Graphics();
      g.position.set(v.x, v.y);
      this.tiles[i] = g;
      this.root.addChild(g);
    }
    // the edge a tile shares with each neighbour, and the map's own rim (no neighbour: j = -1)
    this.edges = eng.tiles.map((t) => {
      const v = cam.tv[t.i]!;
      const out: { j: number; a: Pt; b: Pt }[] = [];
      for (let k = 0; k < 6; k++) {
        // pointy-top hex (corners at 60k - 30 degrees): edge k faces 60k degrees; flat-top, on a
        // board lying down (D186), everything a twelfth of a turn on
        const ang = ((60 * k + (cam.turned ? 30 : 0)) * Math.PI) / 180;
        const mx = v.x + Math.cos(ang) * 0.866, my = v.y + Math.sin(ang) * 0.866 * SQUASH;
        const j = t.nb.find((n) => {
          const w = cam.tv[n]!;
          return Math.abs(w.x - (2 * mx - v.x)) < 0.05 && Math.abs(w.y - (2 * my - v.y)) < 0.05;
        }) ?? -1;
        const a0 = ang - Math.PI / 6, a1 = ang + Math.PI / 6;
        out.push({
          j,
          a: { x: v.x + Math.cos(a0) * LINE_IN, y: v.y + Math.sin(a0) * LINE_IN * SQUASH },
          b: { x: v.x + Math.cos(a1) * LINE_IN, y: v.y + Math.sin(a1) * LINE_IN * SQUASH },
        });
      }
      return out;
    });
    this.root.addChild(this.borders);
    // One dash, not a dark rim under a bright one: two passes on a ring that crosses most of the
    // map was a second honeycomb drawn over the first (D86). Its ink is the board's to pick.
    const ink = this.look.leashInk();
    this.rings = TEAMS.map((tm) => {
      const g = new Graphics();
      const v = cam.tv[baseTile(tm)]!;
      new Pen(g.context).dashedCircle(v.x, v.y, GUARD.leash / FP, 0.3, 0.25, ink, 0.085);
      g.alpha = 0;
      this.root.addChild(g);
      return { g, team: tm as number, on: 0 };
    });
    this.update(eng);
  }

  /** Swaps the look of every tile that changed hands, redraws the borders, and fades each guard's
   *  leash in or out. */
  update(eng: Engine, dt = 0): void {
    for (const r of this.rings) {
      const g = eng.guards[r.team]!;
      const want = !g.dead && g.aim !== 0 ? 1 : 0;
      r.on = want > r.on ? Math.min(1, r.on + dt * RING_IN) : Math.max(0, r.on - dt * RING_OUT);
      r.g.alpha = r.on;
    }
    let dirty = false;
    for (const t of eng.tiles) {
      if (this.owner[t.i] === t.owner) continue;
      this.owner[t.i] = t.owner;
      this.tiles[t.i]!.context = this.look.ctxOf(t);
      dirty = true;
    }
    if (dirty) this.drawBorders(eng);
  }

  /** Along every edge where an owned tile meets a tile its team does not own, a line in the
   *  team's colour just inside the owned tile (two rivals' borders run side by side). */
  private drawBorders(eng: Engine): void {
    const p = this.borderPen.clear();
    for (const t of eng.tiles) {
      const line = TEAM_LINE[t.owner];
      if (!line) continue;
      for (const e of this.edges[t.i]!) {
        if (e.j >= 0 && eng.tiles[e.j]!.owner === t.owner) continue;
        p.line([e.a.x, e.a.y, e.b.x, e.b.y], line, LINE_W, 'round');
      }
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
