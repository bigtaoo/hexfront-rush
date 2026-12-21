// How much of the game's canvas is inside the visible page (D348). A game in a portal's frame can
// be loaded, running and believe itself visible (document.hidden false) while its frame is scrolled
// out of the window or kept out of sight by the host: the browser then draws no frame of it. The
// opening's events carry this figure so that case can be told from a player who saw the board and
// left. An IntersectionObserver without a root measures against the top window, through frames of
// other origins too. Its answers come with the page's rendering: a frame the browser does not draw
// may never hear one, and stays at -1.

/** The part of IntersectionObserver this uses. */
export type ViewObserver = new (
  cb: (entries: readonly { intersectionRatio: number; isIntersecting: boolean }[]) => void,
  init?: { threshold?: number[] },
) => { observe(el: Element): void };

export class CanvasView {
  private seen = -1;

  constructor(el: Element, IO: ViewObserver | undefined = globalThis.IntersectionObserver as unknown as ViewObserver | undefined) {
    if (!IO) return;
    try {
      new IO(
        (entries) => {
          const e = entries[entries.length - 1];
          if (e) this.seen = e.isIntersecting ? Math.max(1, Math.round(e.intersectionRatio * 100)) : 0;
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] },
      ).observe(el);
    } catch {
      /* a browser that will not observe: unknown */
    }
  }

  /** The canvas's share inside the visible page, 0 to 100; -1 while unknown. */
  pct(): number {
    return this.seen;
  }
}
