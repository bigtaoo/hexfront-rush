// Four gilded carved brackets on a box's corners: the menu cards' dressing (index.html .card's
// corner layers, art/STYLE.md "Interface art", D164) carried into the canvas HUD. One painted
// bracket (art/ui/out/corner.png, the top-left one: arms to the right and down) packed into the
// atlas as the frame `corner`, mirrored for the other three, as the page mirrors its one image.

import { Container, Sprite, Texture } from 'pixi.js';
import { atlas } from './art';

/** Which way each corner's copy is mirrored (x, y), top left, top right, bottom left, bottom right. */
const FLIP = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;

export class GiltCorners {
  readonly root = new Container();
  private pieces: Sprite[];

  constructor() {
    this.pieces = FLIP.map(() => new Sprite(Texture.EMPTY));
    this.root.addChild(...this.pieces);
    this.root.visible = false;
  }

  /** On the box x, y, w, h: each bracket `size` px square, `inset` px in from its corner. */
  place(x: number, y: number, w: number, h: number, size: number, inset: number): void {
    const t = this.tex();
    this.root.visible = t.width > 1;
    if (!this.root.visible) return;
    const k = size / t.width;
    this.pieces.forEach((s, i) => {
      const [fx, fy] = FLIP[i]!;
      s.texture = t;
      s.scale.set(k * fx, k * fy);
      s.position.set(fx > 0 ? x + inset : x + w - inset, fy > 0 ? y + inset : y + h - inset);
    });
  }

  hide(): void {
    this.root.visible = false;
  }

  /** The bracket; fetched again while the atlas has not given it yet (EMPTY until then). */
  private tex(): Texture {
    const t = this.pieces[0]!.texture;
    return t !== Texture.EMPTY && t.width > 1 ? t : atlas.tex('corner');
  }
}
