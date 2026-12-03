// What stands around an offer's tile on the board as drawn (offers.ts): whether a soldier's figure
// reaches over the stamp, and whether something tall on a tile below covers its price row. The
// offer layer keeps one and points it at each frame's engine and camera (at).

import type { Engine } from '../sim/engine';
import type { Camera } from './camera';

export class CardCover {
  constructor(
    private eng?: Engine,
    private cam?: Camera,
  ) {}

  /** Points it at this frame's engine and camera. */
  at(eng: Engine, cam: Camera): this {
    this.eng = eng;
    this.cam = cam;
    return this;
  }

  /** Whether a live soldier stands on tile i or on a tile drawn just below it, whose figure reaches
   *  up over i's stamp. `occ` holds the tiles live units stand on this frame. */
  unitOver(occ: ReadonlySet<number>, i: number): boolean {
    const eng = this.eng!, cam = this.cam!;
    if (occ.has(i)) return true;
    const y = cam.tv[i]!.y;
    for (const j of eng.tiles[i]!.nb) if (cam.tv[j]!.y > y && occ.has(j)) return true;
    return false;
  }

  /** Whether something that stands tall sits on a tile BELOW this one, where it would cover the price
   *  row. Only the two neighbours one row down can reach it: a left or right neighbour's centre is
   *  1.73 away and no building is drawn wider than 1.73 minus the lane between two of them
   *  (buildingView.ts), so its silhouette never arrives at the digits in the middle of this tile.
   *
   *  This is read off the camera's `tv`, the drawn board, not off the tile's own row: the red
   *  player's view is a coordinate remap of the same map (camera.ts), so "below" means below on
   *  screen for both. */
  below(i: number): boolean {
    const eng = this.eng!, cam = this.cam!;
    const y = cam.tv[i]!.y;
    for (const j of eng.tiles[i]!.nb) {
      if (cam.tv[j]!.y <= y) continue;
      const n = eng.tiles[j]!;
      if (n.bld || n.obst) return true;
    }
    return false;
  }
}
