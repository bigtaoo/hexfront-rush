// What a panel follows while it is up: the bus's events, a clock, a button's timer. It is let go of all
// at once when the panel is dropped, so nothing goes on drawing a panel that is not there.

import type { MetaBus, MetaEventName, MetaEvents } from '../core/metaBus';

export class Subs {
  private readonly stops: Array<() => void> = [];

  /** False before the panel follows anything, and again once it is dropped. */
  get live(): boolean {
    return this.stops.length > 0;
  }

  /** `f` on each of `names` from now on. */
  on<K extends MetaEventName>(bus: MetaBus, names: readonly K[], f: (e: MetaEvents[K]) => void): this {
    for (const name of names) this.stops.push(bus.on(name, f));
    return this;
  }

  /** Anything else that has to be ended with the panel, by what ends it. */
  add(...stops: ReadonlyArray<() => void>): this {
    this.stops.push(...stops);
    return this;
  }

  drop(): void {
    for (const stop of this.stops.splice(0)) stop();
  }
}
