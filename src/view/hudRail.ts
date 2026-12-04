// The two rails, the HUD's top and bottom bars: walnut bars across the screen, smooth and lit from
// above (viewConst.ts CHROME.rail), a thick dark line along the edge the board is on, a gilt bead
// inside that line, and their shadow falling soft on the board past it. Redrawn only on resize.
//
// THE WOOD IS A FIGURE, NOT GRAIN LINES. The first wooden HUD (D148) was cel-shaded wood with
// grain lines and the player found it ugly and muddy; the rails went smooth. The menu's cards
// (D164) are carved wood with gilt, so the rails take the same board back -- as a waxed figure: a
// few long soft streaks, lighter and darker, a few percent either way, which read as polished wood
// at arm's length and never as stripes. The bead is the cards' gilt brackets' gold, 2 px, inside
// the 5 px rail edge hudFx.ts RAIL_EDGE keeps clear.

import { Container, Texture, TilingSprite } from 'pixi.js';
import { grad, liveGraphics, type Pen } from './pen';
import { CHROME, RAIL_BEAD, RAIL_LINE, RAIL_SHADOW } from './viewConst';

/** The bead's gold, lit from above (the cards' gilt brackets, index.html .card corners). */
const BEAD = [[0, '#f3d398'], [0.5, '#c9944e'], [1, '#8a5a26']] as const;
/** The figure's tile, texture px, and how many texture px make one screen px (a sharp tile on a
 *  2x screen, and long streaks without a huge texture). */
const TILE_W = 512, TILE_H = 128, TILE_K = 0.5;

function rng(seed: number): () => number {
  return () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
}

/** A waxed walnut figure on clear ground: long soft streaks that wave once across the tile, so it
 *  wraps both ways (a streak near the top or bottom is drawn at both wraps). */
function figureTex(): Texture {
  const cv = document.createElement('canvas');
  cv.width = TILE_W;
  cv.height = TILE_H;
  const c = cv.getContext('2d');
  if (!c) return Texture.EMPTY;
  const r = rng(41);
  for (let i = 0; i < 26; i++) {
    const y = r() * TILE_H, light = r() < 0.4;
    c.strokeStyle = light ? `rgba(214,168,110,${0.035 + r() * 0.045})` : `rgba(18,9,2,${0.05 + r() * 0.07})`;
    c.lineWidth = 1.5 + r() * 5;
    c.lineCap = 'round';
    const amp = 1 + r() * 4, ph = r() * 7, k = r() < 0.5 ? 1 : 2;
    for (const oy of [-TILE_H, 0, TILE_H]) {
      c.beginPath();
      for (let x = 0; x <= TILE_W; x += 8) c.lineTo(x, y + oy + Math.sin((x / TILE_W) * Math.PI * 2 * k + ph) * amp);
      c.stroke();
    }
  }
  return Texture.from(cv);
}

export class RailWood {
  /** Under the HUD's parts, bottom first: the two bars, their figures and their edges. Handed over
   *  as loose parts, not one container, so each figure is a part inside its own bar. */
  readonly parts: readonly Container[];
  private under = liveGraphics();
  private over = liveGraphics();
  private grain: TilingSprite[];
  /** The figure, drawn once and shared by every HUD. */
  private static figure: Texture | null = null;

  constructor() {
    const texture = (RailWood.figure ??= figureTex());
    this.grain = [0, 1].map(() => {
      const t = new TilingSprite({ texture, width: 1, height: 1 });
      t.tileScale.set(TILE_K);
      return t;
    });
    this.parts = [this.under.g, ...this.grain, this.over.g];
  }

  /** The top bar `top` px high and the bottom one `bot` px high on a screen W x H. */
  layout(W: number, H: number, top: number, bot: number): void {
    const u = this.under.p.clear(), o = this.over.p.clear();
    this.rail(u, o, this.grain[0]!, 0, top, W, 1);
    this.rail(u, o, this.grain[1]!, H - bot, bot, W, -1);
  }

  /** One rail from y, h high (`dir` 1 = the board is below it). */
  private rail(u: Pen, o: Pen, grain: TilingSprite, y: number, h: number, W: number, dir: 1 | -1): void {
    u.rect(0, y, W, h, grad(CHROME.rail));
    // the figure stops at the dark line; offset per rail so the two bars do not repeat each other
    const edge = dir > 0 ? y + h : y;
    const gy = dir > 0 ? y : y + RAIL_LINE + RAIL_BEAD;
    grain.position.set(0, gy);
    grain.width = Math.max(1, W);
    grain.height = Math.max(1, h - RAIL_LINE - RAIL_BEAD);
    grain.tilePosition.set(dir > 0 ? 0 : -TILE_W * 0.37, dir > 0 ? 0 : -TILE_H * 0.21);
    o.rect(0, dir > 0 ? edge - RAIL_LINE : edge, W, RAIL_LINE, CHROME.line);
    o.rect(0, dir > 0 ? edge - RAIL_LINE - RAIL_BEAD : edge + RAIL_LINE, W, RAIL_BEAD, grad(BEAD));
    // the rail stands over the board, so it throws a shadow on it
    o.rect(0, dir > 0 ? edge : edge - RAIL_SHADOW, W, RAIL_SHADOW, grad(dir > 0 ? CHROME.shadowDown : CHROME.shadowUp));
  }
}
