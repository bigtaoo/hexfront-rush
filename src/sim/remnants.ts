// What is left of a side once its castle is down (D343). A match is won by razing every building
// the rival has, not only its castle, so the troops that reach the castle's rubble must go on to
// whatever still stands: a mine on the flank, a tower at the back, a barracks a mystery raised.
// This keeps, per side, a walking-distance field to the nearest of its buildings, which the enemy's
// troops march down once that castle has fallen (troops.ts) and its own AI reads its threats off
// (ai.ts). The field is worked out from the buildings, which are state, so it is not state of its
// own: it is a cache, rebuilt when the set of buildings changes, and a restored engine starts with
// none and rebuilds it the first time it is asked.

import type { Engine } from './engine';
import { NTILES } from './hex';
import { baseTile } from './map';
import { FAR } from './path';
import type { Building } from './types';

export class Remnants {
  private readonly e: Engine;
  private readonly fields: Int16Array[] = [new Int16Array(NTILES), new Int16Array(NTILES), new Int16Array(NTILES)];
  /** The building set each field was made for: how many, and the sum of their ids. Ids only grow,
   *  so any building added since is bigger than every one in the old set and the pair cannot come
   *  out the same for a different set. -1: never made (a fresh or restored engine). */
  private readonly count = [-1, -1, -1];
  private readonly idSum = [0, 0, 0];
  private readonly q = new Int16Array(NTILES);

  constructor(e: Engine) {
    this.e = e;
  }

  /** The side's castle while it stands, else null. Nothing builds a castle, so the building on
   *  its tile is the castle or something raised on its rubble. */
  castleOf(team: number): Building | null {
    const e = this.e;
    const b = e.ent(e.tiles[baseTile(team)].bld);
    return b && b.kind === 'bld' && b.type === 'base' && b.team === team ? b : null;
  }

  /** How many buildings the side has standing, the castle included. */
  standing(team: number): number {
    let n = 0;
    for (let i = 0, bs = this.e.blds; i < bs.length; i++) if (bs[i]!.team === team) n++;
    return n;
  }

  /** The field the side's enemies march down: to its castle while it stands, then to the nearest
   *  building it has left. */
  goalField(team: number): Int16Array {
    return this.castleOf(team) ? this.e.flow[team]! : this.fieldOf(team);
  }

  /** Walking distance in tiles from every tile to the nearest building of `team`; FAR where none
   *  can be reached (or none stands). */
  fieldOf(team: number): Int16Array {
    const bs = this.e.blds;
    let n = 0, sum = 0;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]!;
      if (b.team !== team) continue;
      n++;
      sum += b.id;
    }
    const d = this.fields[team]!;
    if (n === this.count[team] && sum === this.idSum[team]) return d;
    this.count[team] = n;
    this.idSum[team] = sum;
    const tiles = this.e.tiles, q = this.q;
    d.fill(FAR);
    let tail = 0;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]!;
      if (b.team !== team || d[b.tile] === 0) continue;
      d[b.tile] = 0;
      q[tail++] = b.tile;
    }
    for (let h = 0; h < tail; h++) {
      const i = q[h]!;
      const nb = tiles[i]!.nb;
      for (let k = 0; k < nb.length; k++) {
        const j = nb[k]!;
        if (d[j] === FAR && !tiles[j]!.obst) {
          d[j] = d[i]! + 1;
          q[tail++] = j;
        }
      }
    }
    return d;
  }
}
