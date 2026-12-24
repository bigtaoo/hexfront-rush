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
//
// Goods paid for are the one thing that outweighs a match (D598): once the till has found that the
// other's save was given some that this one lacks (claim()), a match goes on but writes nothing over
// that save, which takes its place at the menu.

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
  /** What is stored holds goods that this tab's save lacks: it waits to be taken. */
  private owed = false;
  /** Storage has shown that it does not answer at once (it never changes over a session). */
  private slow = false;

  constructor(private readonly d: OtherTabDeps) {}

  /** The player is back at this tab. Where storage answers at once, so does this: before the press
   *  that brought them back reaches a button. */
  look(): void {
    if (!this.d.free()) return;
    const got = this.ask();
    if (!(got instanceof Promise)) return this.weigh(got);
    this.asking++;
    void got.catch(() => null).then((text) => {
      this.asking--;
      this.weigh(text);
    });
  }

  /** The till's (till.ts): what is stored was given goods paid for that this tab's save lacks. It is
   *  taken now where it may be, and nothing is written over it until then. Whether it was taken. */
  claim(): Promise<boolean> {
    this.owed = true;
    if (!this.d.free()) return Promise.resolve(false);
    const got = this.ask();
    if (!(got instanceof Promise)) return Promise.resolve(this.adopt(got));
    return got.catch(() => null).then((text) => this.adopt(text));
  }

  /** The menu is up: what a match kept waiting is taken now. */
  settle(): void {
    if (this.owed) void this.claim();
  }

  /** Not the time to begin anything by itself: nobody sees the page, or its save may be about to go. */
  get waiting(): boolean {
    return this.d.hidden() || this.asking > 0;
  }

  /** Another tab has gone on since, and this one is out of sight or lacks goods the other has: its
   *  save must not go over that one. Known only where storage answers at once; elsewhere it is held
   *  back for the goods alone, until they are here, and storage is not asked with every write what
   *  it would answer too late (D637). */
  get behind(): boolean {
    if (this.slow || (!this.owed && !this.d.hidden())) return this.owed;
    const got = this.ask();
    if (got instanceof Promise) {
      void got.catch(() => null);
      return this.owed;
    }
    return got !== null && OtherTab.revOf(got) > this.d.rev();
  }

  private ask(): string | null | Promise<string | null> {
    const got = this.d.stored();
    if (got instanceof Promise) this.slow = true;
    return got;
  }

  private weigh(text: string | null): void {
    this.adopt(text);
    if (!this.asking) this.d.done();
  }

  /** Takes `text` if it may be and is further on; whether it did. */
  private adopt(text: string | null): boolean {
    if (!this.d.free()) return false;
    this.owed = false;
    if (!text || OtherTab.revOf(text) <= this.d.rev()) return false;
    this.d.take(text);
    return true;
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
