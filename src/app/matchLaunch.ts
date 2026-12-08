// The tap that starts a solo match from a panel: the brief's Go, the results' Play again, a quick
// match's level (pageWiring.ts). Setting a match out is the heaviest moment the page has -- a fresh
// engine, the ground laid, every render group built and the HUD's words drawn for the first time --
// and on a phone (the Galaxy A16) it held one frame for 120 to 230 ms. Started inside the tap, that
// frame also held the panel's fade-out back: the finger came up on a screen that did not move. Now
// the panels start their fade first and the match is set out only once that frame is on the screen:
// the fade is the browser's (an opacity animation, dom.ts panelOut), so it plays on while the match
// is built, and the tap answers at once (D197).

import { openPanel } from './dom';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';

/** The longest a launch waits for its frame: a page whose frames are held back still starts. */
const WAIT_MS = 250;

export class MatchLaunch {
  /** The launch waiting for its frame (null: none); a second tap meanwhile is the same launch. */
  private pending: (() => void) | null = null;

  constructor(private readonly g: Game) {}

  /** A match set to start, its panel already fading. */
  get waiting(): boolean {
    return this.pending !== null;
  }

  /** Starts `m` (the last match if none) after the panels' fade-out has reached the screen. Where
   *  the page draws no frames (a test's node) it starts at once. Any screen shown in between (an
   *  ad's end taking the page back to the menu, the fault guard) cancels it. */
  start(m?: MatchKind): void {
    if (this.pending) return;
    if (typeof requestAnimationFrame !== 'function') return this.g.beginMatch(m);
    const state = this.g.state;
    const run = (): void => {
      if (this.pending !== run) return;
      this.pending = null;
      if (this.g.state !== state || openPanel() !== null) return;
      this.g.beginMatch(m);
    };
    this.pending = run;
    this.g.show(null);
    // the frame after the tap carries the fade to the screen; the match is set out in the task
    // after it, and its first frame is drawn in the one after that
    requestAnimationFrame(() => setTimeout(run, 0));
    setTimeout(run, WAIT_MS);
  }
}
