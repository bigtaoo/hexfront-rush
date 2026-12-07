// lookB (lookB.ts): one light over the whole scene, the part of the reference's "physical table"
// look that a flat 2D field can borrow. Every picture throws its cast shadow (art.ts castSprite)
// up and to the right; this layer adds what lies over everything:
// - grain: faint large blotches in the sand, in world space (it moves with the map), so the ground
//   reads as a material and not as a flat fill; multiplied, so it never lightens anything;
// - falloff: the screen multiplied by a NEUTRAL grey that is white (no change) in the lit upper
//   left and 4% down in the lower right corner.
// The textures are small canvases stretched to size: gradients survive any stretch. The battery
// saver turns both off (lightLevel.ts).
//
// BOTH ARE NEUTRAL NOW, AND THAT IS MEASURED (D99). The reference's bare forest ground
// (D:/new/ref, IMG_3717) was read over nine screen cells, filtering to ground pixels alone: its hue
// is 170.0 to 171.7 in every cell -- a spread of one and a half degrees across the whole board --
// while its value moves 0.443 to 0.486 with no gradient by position at all (the variation is the
// patches of D98, which run in every direction). So the reference's atmosphere costs it NO hue and
// no positional value: whatever light it is under does not tint one corner against another.
//
// Ours tinted everything. The falloff ran to a warm grey #dcd2c4, whose blue channel sits 24 points
// under its red, and multiplying the summer meadow #32705e by it turns hue 162.6 into 155.6 and
// drops saturation 0.554 to 0.545 -- on top of a 14% darkening. The grain's blotches were the warm
// #967650 too. Between them they are most of why our whole frame sat at hue 155-160 against the
// reference's 169-172, and a chunk of why our ground ran 0.04 under it in saturation: a warm
// multiply over a teal-green board eats exactly the channel the green is made of.
//
// A grey multiply changes neither hue nor saturation, only value, which is the one thing the
// reference's own light does. And the far corner keeps only 4%, the grain only 3: measured on our
// own board at 420x880 the bare tiles then spanned 0.388 to 0.518 of value where the reference's
// span 0.431 to 0.502 -- nearly twice its spread, because the patches of D98 already spend 0.048 of
// it and a vignette and a grain stacked on top of them put the board's far corner under the
// reference's floor. The patches are the measured structure; these two are framing, and framing
// goes second.
//
// The haze is gone with the tint. It washed the far (top) edge toward a pale warm cream, and the
// reference's far edge is not washed: its top cells read H170.8 S0.539 V0.451 against the bottom's
// H170.8 S0.579 V0.486 -- the far edge is if anything a shade DARKER, and carries the same hue and
// the same saturation. There was nothing there to paint. See DECISIONS.md D87, D99.

import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import { lightLevel } from './lightLevel';
import { TURNED, UPRIGHT } from './viewConst';

/** Size of one grain tile, view units (a hex is 1.73 wide). */
const GRAIN_TILE = 7;

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  return Texture.from(cv);
}

/** Seeded so the sand looks the same every match. */
function rng(seed: number): () => number {
  return () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
}

function grainTex(): Texture {
  const N = 256;
  return canvasTex(N, N, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, N, N);
    const r = rng(7);
    for (let i = 0; i < 70; i++) {
      const x = r() * N, y = r() * N, rad = 14 + r() * 46;
      const dark = r() < 0.6;
      const col = dark ? `rgba(128,128,128,${0.010 + r() * 0.020})` : `rgba(255,255,255,0)`;
      // drawn at the wrapped offsets too, so the tile repeats without a seam
      for (const ox of [-N, 0, N])
        for (const oy of [-N, 0, N]) {
          const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(128,128,128,0)');
          c.fillStyle = g;
          c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
        }
    }
  });
}

function falloffTex(): Texture {
  const N = 256;
  return canvasTex(N, N, (c) => {
    const g = c.createRadialGradient(N * 0.3, N * 0.25, N * 0.08, N * 0.3, N * 0.25, N * 1.15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#fdfdfd');
    g.addColorStop(1, '#f5f5f5');
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
  });
}

export class LightLayer {
  /** Over the ground, under the cards and sprites (world space). */
  readonly grain: TilingSprite;
  /** Over the world, under the HUD (screen space). */
  readonly screen = new Container();
  private falloff = new Sprite(falloffTex());

  constructor() {
    const t = grainTex();
    // over the board standing up or lying down (D186), so it need not be laid again when it turns
    const x0 = Math.min(UPRIGHT.x0, TURNED.x0) - 2, x1 = Math.max(UPRIGHT.x1, TURNED.x1) + 2;
    const y0 = Math.min(UPRIGHT.y0, TURNED.y0) - 2, y1 = Math.max(UPRIGHT.y1, TURNED.y1) + 2;
    this.grain = new TilingSprite({ texture: t, width: ((x1 - x0) * 256) / GRAIN_TILE, height: ((y1 - y0) * 256) / GRAIN_TILE });
    this.grain.scale.set(GRAIN_TILE / 256);
    this.grain.position.set(x0, y0);
    this.grain.blendMode = 'multiply';
    this.falloff.blendMode = 'multiply';
    this.screen.addChild(this.falloff);
    lightLevel.add(this);
  }

  setLit(on: boolean): void {
    this.grain.visible = on;
    this.screen.visible = on;
  }

  resize(W: number, top: number, H: number): void {
    this.falloff.position.set(0, top);
    this.falloff.width = W;
    this.falloff.height = H - top;
  }
}
