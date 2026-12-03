// Which particle layer an emitFx goes to (fx.ts file head): the last made or updated, one per
// renderer; destroying it hands the role back to another live layer. One shared instance.

import type { FxLayer } from './fx';

export class FxRouter {
  /** Every live layer. */
  private alive: FxLayer[] = [];
  /** The layer emits go to, if any. */
  current: FxLayer | null = null;

  /** A new layer: it takes the emits. */
  add(l: FxLayer): void {
    this.alive.push(l);
    this.current = l;
  }

  /** A layer drew: it takes the emits. */
  focus(l: FxLayer): void {
    this.current = l;
  }

  /** A layer is gone: the last live one takes the emits, if it had them. */
  remove(l: FxLayer): void {
    const i = this.alive.indexOf(l);
    if (i >= 0) this.alive.splice(i, 1);
    if (this.current === l) this.current = this.alive[this.alive.length - 1] ?? null;
  }
}

/** The page's one emit route. */
export const fxRouter = new FxRouter();
