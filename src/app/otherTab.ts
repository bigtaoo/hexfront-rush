// Two tabs of one player (D567). Each plays from a save of its own, read when it opened, and writes all
// of it: the tab left open since the morning would put the morning's save over the evening's. So a tab
// the player comes back to looks at what is stored first, and takes it when it is further on than its
// own. Which is further is told by a number that grows with every write (save.ts rev), never by the
// text alone: a host may answer with an older save than the one it was last given, and that one must
// not win. Never during a match, whose end writes into the save it began with.

export interface OtherTabDeps {
  /** The number of this tab's save. */
  rev: () => number;
  /** What is stored now, by whichever tab; null: nothing, or not known. */
  stored: () => string | null | Promise<string | null>;
  /** Whether the save may be replaced now. */
  free: () => boolean;
  /** `text` takes the place of this tab's save. */
  take: (text: string) => void;
}

export class OtherTab {
  constructor(private readonly d: OtherTabDeps) {}

  /** The player is back at this tab. Where storage answers at once, so does this: before the press
   *  that brought them back reaches a button. */
  look(): void {
    if (!this.d.free()) return;
    const got = this.d.stored();
    if (got instanceof Promise) void got.then((text) => this.weigh(text), () => {});
    else this.weigh(got);
  }

  private weigh(text: string | null): void {
    if (text && this.d.free() && OtherTab.revOf(text) > this.d.rev()) this.d.take(text);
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
