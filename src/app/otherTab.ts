// Two tabs of one player (D567). Each plays from a save of its own, read when it opened, and writes all
// of it: the tab left open since the morning would put the morning's save over the evening's. So a tab
// the player comes back to looks at what is stored first, and takes it when it is further on than its
// own. Which is further is told by a number that grows with every write (save.ts rev), never by the
// text alone: a host may answer with an older save than the one it was last given, and that one must
// not win. Never during a match, whose end writes into the save it began with.
//
// Nor may a tab out of sight write over a newer save meanwhile (D595): its panels' clocks run on. The
// first write after another tab's is held back, and a new day waits until the player is back and the
// look is over.

export interface OtherTabDeps {
  /** The number of this tab's save. */
  rev: () => number;
  /** What is stored now, by whichever tab; null: nothing, or not known. */
  stored: () => string | null | Promise<string | null>;
  /** Whether the save may be replaced now. */
  free: () => boolean;
  /** `text` takes the place of this tab's save. */
  take: (text: string) => void;
  /** The look is over, whatever it found: what waited for it goes on. */
  done: () => void;
  /** Whether the page is out of sight. */
  hidden: () => boolean;
}

export class OtherTab {
  /** How many looks a slow host still owes an answer to. */
  private asking = 0;

  constructor(private readonly d: OtherTabDeps) {}

  /** The player is back at this tab. Where storage answers at once, so does this: before the press
   *  that brought them back reaches a button. */
  look(): void {
    if (!this.d.free()) return;
    const got = this.d.stored();
    if (!(got instanceof Promise)) return this.weigh(got);
    this.asking++;
    void got.catch(() => null).then((text) => {
      this.asking--;
      this.weigh(text);
    });
  }

  /** Not the time to begin anything by itself: nobody sees the page, or its save may be about to go. */
  get waiting(): boolean {
    return this.d.hidden() || this.asking > 0;
  }

  /** Out of sight, and another tab has gone on since: this one's save must not go over that. Known
   *  only where storage answers at once. */
  get behind(): boolean {
    if (!this.d.hidden()) return false;
    const got = this.d.stored();
    return typeof got === 'string' && OtherTab.revOf(got) > this.d.rev();
  }

  private weigh(text: string | null): void {
    if (text && this.d.free() && OtherTab.revOf(text) > this.d.rev()) this.d.take(text);
    if (!this.asking) this.d.done();
  }

  private static revOf(text: string): number {
    try {
      const rev = (JSON.parse(text) as { rev?: unknown } | null)?.rev;
      return Number.isSafeInteger(rev) ? (rev as number) : -1;
    } catch {
      return -1;
    }
  }
}
