// The table the board lies on. Everything outside the map used to be one flat brown fill: on a
// 16:9 screen the map is a tall narrow column, so half the opening frame was an empty void and the
// first screen read as cheap (lookB.ts). The toys are hand-carved pieces on a table (light.ts),
// so what surrounds them is that table: a waxed wooden top in world space, with the board's own
// cast shadow on it. One tiling sprite and one static Graphics: two draw calls, no per-frame work.

import { Container, Graphics, Texture, TilingSprite } from 'pixi.js';
import { hexPts } from './pen';
import { MAP_X0, MAP_X1, MAP_Y0, MAP_Y1, type Pt } from './viewConst';

/** One wood tile, view units (a hex is 1.73 wide): two planks to a tile. */
const PLANK = 9;
/** How far the table reaches around the map, view units: past the widest screen at full zoom-out. */
const SPAN = 240;
/** The lit lip along the board's far rim: the light stands upper left (lookB.ts), so the top edge
 *  of a thick board catches it. Drawn above the shadow and below the slab, offset up, so all that
 *  shows is a bright sliver along the top — the far side of a block, not a line. */
const LIP = { dy: -0.07, c: 0x9a7044 };
/** The board's own thickness: its silhouette extruded down, darkest at the bottom, under the tiles
 *  and over the shadow. Without it the map was a decal printed on the table. */
const SLAB = [
  { dy: 0.34, c: 0x241708 },
  { dy: 0.24, c: 0x332110 },
  { dy: 0.14, c: 0x432c18 },
  // the groove floor: with the tiles cut back (groundLook.ts TILE_R) this is what shows between them
  { dy: 0.0, c: 0x4e351d },
];
/** The board's cast shadow, down and to the right of the light (lookB CAST): a tight contact edge
 *  and passes that spread and fade, which is what a blur would do at a fraction of its cost. */
const SHADOW = [
  { dx: 0.02, dy: 0.03, r: 1.0, a: 0.34 },
  { dx: 0.09, dy: 0.11, r: 1.02, a: 0.2 },
  { dx: 0.22, dy: 0.26, r: 1.05, a: 0.14 },
  { dx: 0.44, dy: 0.5, r: 1.09, a: 0.1 },
  { dx: 0.75, dy: 0.84, r: 1.13, a: 0.07 },
  { dx: 1.15, dy: 1.28, r: 1.18, a: 0.05 },
];

function rng(seed: number): () => number {
  return () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
}

/** A waxed oak top: long grain along the planks, a groove between them. Seamless both ways — the
 *  grain waves over exactly one tile width, and a line near an edge is drawn at both wraps. */
function woodTex(): Texture {
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#6b482c';
  c.fillRect(0, 0, N, N);
  const r = rng(23);
  for (let i = 0; i < 120; i++) {
    const y = r() * N, light = r() < 0.45;
    c.strokeStyle = light ? `rgba(199,155,106,${0.04 + r() * 0.07})` : `rgba(52,33,18,${0.04 + r() * 0.08})`;
    c.lineWidth = 0.6 + r() * 2.4;
    const amp = 0.8 + r() * 3.2, ph = r() * 7;
    for (const oy of [-N, 0, N]) {
      c.beginPath();
      for (let x = 0; x <= N; x += 8) c.lineTo(x, y + oy + Math.sin((x / N) * Math.PI * 2 + ph) * amp);
      c.stroke();
    }
  }
  // the groove between two planks, with the light catching its far lip
  for (const y of [0, N / 2]) {
    c.strokeStyle = 'rgba(40,25,13,0.5)';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(N, y);
    c.stroke();
    c.strokeStyle = 'rgba(206,166,120,0.14)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, y + 2);
    c.lineTo(N, y + 2);
    c.stroke();
  }
  return Texture.from(cv);
}

export class TableLayer {
  /** Under the ground, in world space: the table slides and zooms with the board. */
  readonly root = new Container();
  private shade = new Graphics();
  /** The planks, drawn once and shared by every table. */
  private static wood: Texture | null = null;

  constructor() {
    const texture = (TableLayer.wood ??= woodTex());
    const cx = (MAP_X0 + MAP_X1) / 2, cy = (MAP_Y0 + MAP_Y1) / 2;
    const wood = new TilingSprite({ texture, width: (SPAN * 2 * 256) / PLANK, height: (SPAN * 2 * 256) / PLANK });
    wood.scale.set(PLANK / 256);
    wood.position.set(cx - SPAN, cy - SPAN);
    this.root.addChild(wood, this.shade);
  }

  /** The board's shadow for this map: every tile's hex in one union per pass, so the overlaps do
   *  not stack up, drawn once per match. `tv` is the camera's per tile view position; `flat`, the
   *  board lying down (D186). */
  build(tv: readonly Pt[], flat = false): void {
    const ctx = this.shade.context;
    ctx.clear();
    for (const s of SHADOW) {
      ctx.beginPath();
      for (const v of tv) ctx.poly(hexPts(v.x + s.dx, v.y + s.dy, s.r, flat), true);
      ctx.fill({ color: 0x26180c, alpha: s.a });
    }
    ctx.beginPath();
    for (const v of tv) ctx.poly(hexPts(v.x, v.y + LIP.dy, 1.01, flat), true);
    ctx.fill({ color: LIP.c });
    for (const s of SLAB) {
      ctx.beginPath();
      for (const v of tv) ctx.poly(hexPts(v.x, v.y + s.dy, 1.01, flat), true);
      ctx.fill({ color: s.c });
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
