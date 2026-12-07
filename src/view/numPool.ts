// Damage numbers, used again (D191). A fight puts up dozens of them a second, and each was a new
// Num whose glyphs were new Sprites, thrown away a second later. Worse, a Sprite once drawn sits on
// the renderer's GC list until it is destroyed or a minute goes by unused, and the numbers were let
// go with a bare destroy(), which leaves the children alive: after a big fight some 650 glyph
// sprites, with their batch data, were still held a minute and a half on. Here a number that is
// done is hidden in its parent and handed out again for the next hit; past `cap` spare ones it is
// destroyed (Num.destroy takes its glyphs with it).

import type { Container } from 'pixi.js';
import { Num } from './digits';

export class NumPool {
  private readonly free: Num[] = [];

  /** `parent` is where the numbers live, shown or spare. */
  constructor(private readonly parent: Container, private readonly cap = 48) {}

  /** A number to show, a spare one if there is one. Its text and look are set by the caller. */
  take(): Num {
    const n = this.free.pop();
    if (n) {
      n.visible = true;
      return n;
    }
    return this.parent.addChild(new Num());
  }

  /** A number done with: hidden and kept for the next take(), or destroyed past the cap. */
  give(n: Num): void {
    if (this.free.length >= this.cap) {
      n.destroy();
      return;
    }
    n.visible = false;
    this.free.push(n);
  }

  /** How many spare numbers are kept (for tests). */
  get spare(): number {
    return this.free.length;
  }
}
