// The loading screen's bar (index.html #loading), driven by what has really come in: the portal's
// Bridge up, the game's code (its bytes, counted as they come: codeLoad.ts), the first atlas pages'
// bytes, the menu on screen. The same numbers go to the platform while it is still loading
// (Playgama's setGameLoadingProgress, platform/types.ts loadingProgress).
//
// The screen itself is the page's (index.html's inline script, window.__hfLoad: D184): it is there
// before any of the game's code, creeps while nothing is known, shows the figure, and puts up a
// reload button when nothing has come in for a long while. This class tells it where the bar is.
//
// The same screen covers the short wait before a match whose troops' pages are not in yet
// (artGate.ts, art.ts whenPages): then the bar is that page's bytes, and the platform hears nothing
// (the game told it long ago it was ready). A wait that takes the screen over from the start without
// it ever going (a first visit goes straight into the tutorial: boot.ts, D184) carries on the start's
// bar from where it stood, so a slow line never sees it run back to 0.

import type { Platform } from '../platform/types';

/** The page's loading screen (index.html, window.__hfLoad). */
export interface LoadScreen {
  /** the bar at `v` (0..1); a reading past the last one restarts its stall watch */
  set(v: number): void;
  /** the start failed: a button that loads the page again */
  fail(): void;
  /** the game is up: the screen goes, unwatched from now on */
  done(): void;
  /** up again over a wait after the start, unwatched */
  show(): void;
  hide(): void;
}

declare global {
  interface Window {
    __hfLoad?: LoadScreen;
  }
}

/** Where each stretch of the start ends on the bar (0..1), by the bytes each brings: the code
 *  (~1 MB before compression, Pixi's start chunks with it) is most of the wait, the first atlas
 *  pages (~0.26-0.5 MB) the rest. */
export const STAGES = {
  /** main.playgama.ts: Bridge answered initialize() (the page's own creep stops short of this) */
  bridge: 0.05,
  /** the game's code is in (codeLoad.ts counts its bytes up to here; boot.ts starts) */
  code: 0.62,
  /** the first atlas pages are in (art.ts loadArt): the stretch the bytes move the bar through */
  art: 0.97,
  /** the same on a first visit: the tutorial's troops' page (~1 MB, under the same screen: done's
   *  `then`) fills the rest */
  firstArt: 0.8,
  /** the menu is on screen */
  menu: 1,
} as const;

/** The page's screen, if it has one (none in the tests). */
export const pageScreen = (): LoadScreen | null => (typeof window === 'undefined' ? null : (window.__hfLoad ?? null));

export class Loading {
  private shown = 0;
  private reporting = true;
  /** Where the bar of a wait after the start begins (cover): 0, or where the start's bar stood when
   *  the wait took the screen over from it (done's `then`). */
  private base = 0;
  /** While done() hands the screen over: where the start's bar stood. */
  private carry: number | null = null;
  private up = true;

  constructor(
    private readonly platform?: Pick<Platform, 'loadingProgress'>,
    private readonly screen: LoadScreen | null = pageScreen(),
  ) {}

  /** The screen is over the game: the start's, until done(), or a later wait's (cover). What is
   *  drawn under it is not a frame the player sees (readySignal.ts, openingWatch.ts). */
  get covering(): boolean {
    return this.up;
  }

  /** The bar at `f` (0..1). It never goes back while the game starts; `reset` lets it. */
  set(f: number, reset = false): void {
    const v = Math.min(1, Math.max(0, f));
    if (!reset && v <= this.shown) return;
    this.shown = v;
    this.screen?.set(v);
    if (this.reporting) this.platform?.loadingProgress?.(v * 100);
  }

  /** A function mapping 0..1 of one stretch, from where the bar is now up to `to`, onto the bar. */
  stretch(to: number): (f: number) => void {
    const from = this.shown;
    return (f) => this.set(from + (to - from) * Math.min(1, Math.max(0, f)));
  }

  /** The game is up: the screen goes, and from now on the platform hears nothing of it. `then` runs
   *  before the screen can be seen to go: a wait it covers (the first run's tutorial, a rejoined
   *  online match) carries on the start's bar instead of beginning its own at 0. */
  done(then?: () => void): void {
    const at = this.shown;
    this.set(STAGES.menu);
    this.reporting = false;
    this.screen?.done();
    this.up = false;
    this.carry = at;
    try {
      then?.();
    } finally {
      this.carry = null;
    }
  }

  /** The screen over everything for a wait after the start (its bar: waitAt). */
  cover(): void {
    this.reporting = false;
    this.base = this.carry ?? 0;
    this.carry = null;
    this.set(this.base, true);
    this.screen?.show();
    this.up = true;
  }

  /** The bar of the wait under cover() at `f` (0..1) of it: from where it began up to the full bar. */
  waitAt(f: number): void {
    this.set(this.base + (1 - this.base) * Math.min(1, Math.max(0, f)));
  }

  uncover(): void {
    this.screen?.hide();
    this.up = false;
  }
}
