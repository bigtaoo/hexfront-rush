// Draw order by depth for a container's children, written so Pixi rebuilds its draw list only when
// the order really changes (D189). Each piece used to carry its depth (its foot's y) as its
// zIndex; a troop walking changed its y every frame, and every zIndex change marks the render
// group's structure changed, so Pixi threw away and rebuilt the whole board's instruction list
// every frame of a match -- a tenth of the frame's script time, and much of its garbage. Here a
// child's zIndex is its RANK by depth: a troop walking along a row keeps its rank, and the list is
// rebuilt only on the frames one piece passes another.
//
// A frame: set() each child's depth (a child never set sorts by depth 0), then apply().

import type { Container } from 'pixi.js';

export class DepthOrder {
  private readonly depth = new Map<Container, number>();
  private readonly list: Container[] = [];
  private readonly keys: number[] = [];

  constructor(private readonly root: Container) {}

  /** This child's depth (its foot's y): the lower on screen, the later it is drawn. */
  set(c: Container, depth: number): void {
    this.depth.set(c, depth);
  }

  /** Ranks the children by depth and gives each its rank as its zIndex, touching only the ones
   *  whose rank moved. Ties keep the order they had. */
  apply(): void {
    const kids = this.root.children, list = this.list, keys = this.keys, depth = this.depth;
    const n = kids.length;
    list.length = n;
    keys.length = n;
    for (let i = 0; i < n; i++) {
      const c = kids[i]!;
      list[i] = c;
      keys[i] = depth.get(c) ?? 0;
    }
    // insertion sort: the children are already in last frame's order, so this is a pass or two
    for (let i = 1; i < n; i++) {
      const c = list[i]!, k = keys[i]!;
      let j = i - 1;
      while (j >= 0 && keys[j]! > k) {
        list[j + 1] = list[j]!;
        keys[j + 1] = keys[j]!;
        j--;
      }
      list[j + 1] = c;
      keys[j + 1] = k;
    }
    for (let i = 0; i < n; i++) if (list[i]!.zIndex !== i) list[i]!.zIndex = i;
    list.length = 0;
    // a child taken away without forget() leaves its depth behind: forget those once they outnumber
    // the rest (forEach may delete the entry it visits; spreading the keys made an array, D193)
    if (depth.size > 2 * n + 16) depth.forEach((_, c, all) => {
      if (c.parent !== this.root) all.delete(c);
    });
  }

  /** Forgets this child's depth (it moved to another container). */
  forget(c: Container): void {
    this.depth.delete(c);
  }

  /** Forgets every depth (the children were all taken away). */
  clear(): void {
    this.depth.clear();
  }
}
