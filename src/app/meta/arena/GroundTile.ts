// A big tier's ground as a handful of tiles, in the very colours the board gets (view/arenaGround.ts):
// what is unlocked is shown and not only named. Drawn as one small SVG; for the unlocking the tiles
// come up one after another (arena.css, .m-arena-land.rise).

import { ARENA_SKINS } from '../../../view/arenaGround';
import { el } from '../ui/el';

/** Tiles as [column, row], from the back row to the front, so that a nearer one covers a further. */
const TILES = [[1, 0], [3, 0], [5, 0], [0, 1], [2, 1], [4, 1], [6, 1], [1, 2], [3, 2], [5, 2]] as const;
/** The one under water, on a ground that has any. */
const LAKE = 5;
/** Half a tile's width, a row's height, how deep a tile's side is. */
const W = 12, H = 15, DEEP = 5;

const hex = (x: number, y: number): string =>
  [[0, -9], [W, -4.5], [W, 4.5], [0, 9], [-W, 4.5], [-W, -4.5]].map(([dx, dy]) => `${x + dx!},${y + dy!}`).join(' ');

export class GroundTile {
  readonly el: HTMLElement;

  constructor(big: number, rise = false) {
    const { top, grid, side, water } = ARENA_SKINS[big]!;
    const tiles = TILES.map(([col, row], i) => {
      const x = W + 1 + col * W, y = 11 + row * H, lake = i === LAKE ? water : null;
      const face = lake ? lake[0] : top[i % top.length]![0];
      return `<g style="--i:${i}"><polygon points="${hex(x, y + DEEP)}" fill="${lake ? lake[1] : side}"/>` +
        `<polygon points="${hex(x, y)}" fill="${face}" stroke="${lake ? lake[1] : grid}" stroke-width="1"/></g>`;
    });
    this.el = el('span', `m-arena-land${rise ? ' rise' : ''}`);
    this.el.setAttribute('aria-hidden', 'true');
    // numbers and the skins' own colours only: nothing of a player's goes in here
    this.el.innerHTML = `<svg viewBox="0 0 ${2 * W + 2 + 6 * W} ${22 + 2 * H + DEEP}">${tiles.join('')}</svg>`;
  }
}
