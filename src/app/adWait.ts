// The button that asked for a rewarded ad shows that the ad is on its way (D657): the host may take
// up to 15 s to bring one, and until then nothing on the page said that the tap had been heard.
//
// A button is marked as it is tapped and lit when the ad is really asked for, which may be later
// (another ad is still out) or never. It goes out with the ad's answer or its limit (adFlight.ts), so
// unlike the caller's `done` (Ads.watch) it always comes, and the button may be held until then.

export class AdWait {
  private asked: Element | null = null;
  private lit: Element | null = null;

  /** `el` was tapped to see an ad; the next one asked for is its. */
  mark(el: Element): void {
    this.asked = el;
  }

  /** An ad was asked of the host. */
  start(): void {
    this.end();
    this.lit = this.asked;
    this.asked = null;
    this.lit?.setAttribute('aria-busy', 'true');
    this.lit?.setAttribute('data-wait', '');
  }

  /** It is over, or given up. */
  end(): void {
    this.lit?.removeAttribute('aria-busy');
    this.lit?.removeAttribute('data-wait');
    this.lit = null;
  }

  /** Whether the ad on its way is this button's. */
  on(el: Element): boolean {
    return this.lit === el;
  }
}

/** The page's own; tests make theirs. */
export const adWait = new AdWait();
