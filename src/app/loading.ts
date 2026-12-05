// The loading screen's bar (index.html #loading), driven by what has really come in rather than the
// back-and-forth it plays on its own: the portal's Bridge up, the game's code, the first atlas pages'
// bytes (most of the wait), the menu on screen. The same numbers go to the platform while it is
// still loading (Playgama's setGameLoadingProgress, platform/types.ts loadingProgress).
//
// The same screen covers the short wait before a match whose troops' pages are not in yet
// (boot.ts, art.ts whenPages): then the bar is that page's bytes, and the platform hears nothing (the
// game told it long ago it was ready).

import type { Platform } from '../platform/types';

/** Where each stretch of the start ends on the bar (0..1). */
export const STAGES = {
  /** main.playgama.ts: Bridge answered initialize() */
  bridge: 0.08,
  /** the game's code is in and running (boot.ts starts) */
  code: 0.18,
  /** the first atlas pages are in (art.ts loadArt): the stretch the bytes move the bar through */
  art: 0.92,
  /** the menu is on screen */
  menu: 1,
} as const;

export class Loading {
  private shown = 0;
  private reporting = true;

  constructor(
    private readonly platform?: Pick<Platform, 'loadingProgress'>,
    private readonly root: HTMLElement | null = typeof document === 'undefined' ? null : document.getElementById('loading'),
  ) {}

  private get bar(): HTMLElement | null {
    return this.root?.querySelector<HTMLElement>('.bar i') ?? null;
  }

  /** The bar at `f` (0..1). It never goes back while the game starts; `reset` lets it. */
  set(f: number, reset = false): void {
    const v = Math.min(1, Math.max(0, f));
    if (!reset && v <= this.shown) return;
    this.shown = v;
    const bar = this.bar;
    if (bar) {
      // the bar's own animation is the stand-in for not knowing; from here it knows
      bar.style.animation = 'none';
      bar.style.width = '100%';
      bar.style.transform = 'none';
      // clipped, not resized: a clip is drawn without laying the screen out again, and unlike a
      // scaleX it keeps the fill's rounded ends round (scaled, a 6% fill had square ones)
      bar.style.clipPath = barClip(v);
    }
    if (this.reporting) this.platform?.loadingProgress?.(v * 100);
  }

  /** A function mapping 0..1 of one stretch, from where the bar is now up to `to`, onto the bar. */
  stretch(to: number): (f: number) => void {
    const from = this.shown;
    return (f) => this.set(from + (to - from) * Math.min(1, Math.max(0, f)));
  }

  /** The game is up: the screen goes, and from now on the platform hears nothing of it. */
  done(): void {
    this.set(STAGES.menu);
    this.reporting = false;
    this.root?.classList.add('hidden');
  }

  /** The screen over everything for a wait after the start, its bar at `f`. */
  cover(f = 0): void {
    this.reporting = false;
    this.set(f, true);
    this.root?.classList.remove('hidden');
  }

  uncover(): void {
    this.root?.classList.add('hidden');
  }
}

/** The loading bar's fill at `v` (0..1): the full bar clipped from the right, its end rounded as
 *  the groove is (index.html #loading .bar i: border-radius 6px). */
export const barClip = (v: number): string => `inset(0 ${(100 - Math.min(1, Math.max(0, v)) * 100).toFixed(1)}% 0 0 round 6px)`;

