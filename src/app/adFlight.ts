// One ad, from the asking to its answer, with an end to the waiting. A platform is to answer always,
// and Playgama's part keeps limits of its own (AD_START_MS, AD_PLAY_MS in bridge.ts); a promise that
// never settles all the same would keep every later ad out and every button waiting. The limits here
// are past those, so they only ever pass where the platform has none or lost its own: one for the ad
// to open, and one, from then on, for it to end.
//
// Given up is not over: the ad may open yet, end yet, and be watched through. Whoever asked hears of
// that apart from the answer (`late`), so that a bonus is paid and nothing else happens twice.

/** An ad not on screen by then is given up: past AD_START_MS, and before a button that heard nothing
 *  may ask again (FlipPanel's ASK_AGAIN_MS). */
export const AD_OPEN_LIMIT_MS = 18_000;
/** An ad on screen with no end by then is given up: past AD_PLAY_MS. */
export const AD_SHOW_LIMIT_MS = 310_000;

export interface AdListener {
  /** It is on screen, in time or after it was given up. */
  opened(): void;
  /** The answer, once: whether the platform said yes, or null when it said nothing in time. */
  over(ok: boolean | null): void;
  /** What came of one given up: null when it opened after all and has not ended in its time either,
   *  then its answer, once, should it come. */
  late(ok: boolean | null): void;
}

export class AdFlight {
  /** It has been on screen. */
  shown = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private givenUp = false;
  private answered = false;

  constructor(private readonly to: AdListener) {}

  /** Asks the platform; a throw or a rejection is a no. */
  start(ask: (onStart: () => void) => Promise<boolean>): void {
    this.limit(AD_OPEN_LIMIT_MS);
    let answer: Promise<boolean>;
    try {
      answer = ask(() => this.open());
    } catch {
      answer = Promise.resolve(false);
    }
    void answer.catch(() => false).then((ok) => this.answer(ok));
  }

  private open(): void {
    if (this.answered) return;
    this.shown = true;
    this.limit(AD_SHOW_LIMIT_MS);
    this.to.opened();
  }

  private answer(ok: boolean): void {
    this.answered = true;
    this.stop();
    if (this.givenUp) this.to.late(ok);
    else this.to.over(ok);
  }

  private limit(ms: number): void {
    this.stop();
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.givenUp) return this.to.late(null);
      this.givenUp = true;
      this.to.over(null);
    }, ms);
  }

  private stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
