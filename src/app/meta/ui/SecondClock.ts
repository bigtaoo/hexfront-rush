// The one timer of everything on the meta screens that is written over once a second (D681): a shelf of
// offers, the mine cart, the nests. One each would wake the phone a dozen times a second for what is
// drawn once. It runs only while someone listens, the screens are up and the page is in sight; whoever
// is listening is told at once when it goes on, as time has not stood still.

const TICK_MS = 1000;

export class SecondClock {
  private static readonly pages = new WeakMap<Document, SecondClock>();
  private readonly told = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private up = true;

  /** The page's own. */
  static get page(): SecondClock {
    let c = SecondClock.pages.get(document);
    if (!c) SecondClock.pages.set(document, (c = new SecondClock(document)));
    return c;
  }

  constructor(private readonly doc: Pick<Document, 'hidden' | 'addEventListener'>) {
    doc.addEventListener('visibilitychange', () => this.look(true));
  }

  /** Calls `f` every second; returns what ends it. */
  each(f: () => void): () => void {
    this.told.add(f);
    this.look(false);
    return () => {
      this.told.delete(f);
      this.look(false);
    };
  }

  /** Whether the screens it is for are up (MetaShell). */
  show(up: boolean): void {
    if (this.up === up) return;
    this.up = up;
    this.look(true);
  }

  /** Runs or stands as it should. `back`: what is shown may be old. */
  private look(back: boolean): void {
    const go = this.told.size > 0 && this.up && !this.doc.hidden;
    if (go === (this.timer !== null)) return;
    if (!go) {
      clearInterval(this.timer!);
      this.timer = null;
      return;
    }
    this.timer = setInterval(() => this.tick(), TICK_MS);
    if (back) this.tick();
  }

  private tick(): void {
    // one that ends another on the way: that one is not told any more
    for (const f of [...this.told]) if (this.told.has(f)) f();
  }
}
