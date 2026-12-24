// How often a break asks for an interstitial (D658): after INTER_MATCHES matches or INTER_GAP_MS since
// the last one that was on screen, whichever comes first, and at the first break that fits. Before,
// every fitting break asked, and with the host's own interval of a minute somebody losing quick
// matches saw an ad after each of them. The host may still hold back what is asked for.
//
// Only one that came on screen counts: a break the host left without one is not a rest from ads.

export const INTER_MATCHES = 2;
export const INTER_GAP_MS = 180_000;

export class InterPace {
  /** When the last one came on screen; null: none yet since the page was opened. */
  private at: number | null = null;
  private matches = 0;

  /** `now`: ms of a clock that is never put back. */
  constructor(private readonly now: () => number = () => performance.now()) {}

  /** A match came to its end. */
  played(): void {
    this.matches++;
  }

  /** One came on screen. */
  shown(): void {
    this.at = this.now();
    this.matches = 0;
  }

  /** Whether this break may ask. */
  get due(): boolean {
    return this.at === null || this.matches >= INTER_MATCHES || this.now() - this.at >= INTER_GAP_MS;
  }
}
