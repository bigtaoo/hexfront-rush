// Time left until a moment: the shop's next day, a free recruit, a season's end. It takes the clock it
// is to run on (the systems' own, which a player cannot set back: core/clock.ts) and stops by itself
// once its panel is gone, so no panel has to remember it. All of them go by one timer (SecondClock.ts).

import { el, text } from './el';
import { SecondClock } from './SecondClock';
import { clockText } from './words';

export interface CountdownOpts {
  /** The moment, in the clock's ms. */
  until: number;
  now: () => number;
  /** Called once, on the tick that finds the time over. */
  onEnd?: () => void;
  /** Its words around the time; the bare time without. */
  words?: (left: string) => string;
}

export class Countdown {
  readonly el: HTMLElement = el('span', 'm-clock');
  /** Ends its place on the clock; null while it stands. */
  private off: (() => void) | null = null;
  private seen = false;

  constructor(private o: CountdownOpts) {
    this.start();
  }

  set(o: Partial<CountdownOpts>): void {
    this.o = { ...this.o, ...o };
    this.start();
  }

  get left(): number {
    return Math.max(0, this.o.until - this.o.now());
  }

  stop(): void {
    this.off?.();
    this.off = null;
  }

  private start(): void {
    this.stop();
    this.show();
    if (this.left > 0) this.off = SecondClock.page.each(() => this.tick());
  }

  private tick(): void {
    // built and not yet put in place is no reason to stop; put in place and taken out again is
    if (this.el.isConnected) this.seen = true;
    else if (this.seen) return this.stop();
    this.show();
    if (this.left > 0) return;
    this.stop();
    this.o.onEnd?.();
  }

  private show(): void {
    const s = clockText(this.left);
    text(this.el, this.o.words ? this.o.words(s) : s);
  }
}
