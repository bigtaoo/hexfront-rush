// The tap that starts a solo match from a panel: the brief's Go, the results' Play again, a quick
// match's level (pageWiring.ts). Setting a match out is the heaviest moment the page has -- a fresh
// engine, the ground laid, every render group built and the HUD's words drawn for the first time --
// and on a phone (the Galaxy A16) it held one frame for 120 to 230 ms. Started inside the tap, that
// frame also held the panel's fade-out back: the finger came up on a screen that did not move. Now
// the panels start their fade first and the match is set out only once that frame is on the screen:
// the fade is the browser's (an opacity animation, dom.ts panelOut), so it plays on while the match
// is built, and the tap answers at once (D197).

import type { ConfigInput } from '../sim/setup';
import { matchConfig, type MatchKind } from './campaignUi';
import { openPanel } from './dom';
import type { Game } from './game';
import type { MetaSide } from './meta/core/loadoutDraft';
import { rivalSide, type MetaRival } from './meta/core/metaRival';
import { joinSide } from './meta/core/sides';

/** The meta game's own matches: each is played against a rival it brings along. */
export type MetaKind = Extract<MatchKind, { kind: 'arena' | 'exped' | 'elite' }>;

/** The longest a launch waits for its frame: a page whose frames are held back still starts. */
const WAIT_MS = 250;

export class MatchLaunch {
  /** The launch waiting for its frame (null: none); a second tap meanwhile is the same launch. */
  private pending: (() => void) | null = null;

  /** The meta match last set out: the rival is good for that very match (the same object), so
   *  Play again meets it again and any other match does not. */
  private set: { m: MetaKind; rival: MetaRival; mine?: MetaSide } | null = null;

  constructor(private readonly g: Game) {}

  /** Starts a match of the meta game's against `rival`. `mine` is the player's side where the mode
   *  has its own (the expedition's worn castle and its picks); left out, it is the loadout. */
  meta(m: MetaKind, rival: MetaRival, mine?: MetaSide): void {
    if (this.pending) return;
    this.set = { m, rival, ...(mine ? { mine } : {}) };
    this.start(m);
  }

  /** The rival of the match being played or last played; null when it has none of its own. */
  get rival(): MetaRival | null {
    return this.set && this.set.m === this.g.match ? this.set.rival : null;
  }

  /** What the match is played with: matchConfig's own setup, the player's build on top of it, the
   *  rival of a meta match in place of the quick match's. With the meta game off, and always in
   *  the tutorial and the daily challenge, exactly matchConfig's. The arena and the expedition are
   *  played without luck (META-PLAN.md section 3): there a win is worth something. */
  config(m: MatchKind, seed: number, tutorial: boolean): ConfigInput {
    const { save, hub } = this.g;
    const c = matchConfig(m, save, seed);
    const set = this.set?.m === m ? this.set : null;
    const mine = set?.mine ?? hub.loadout.compile(save, tutorial ? 'tutorial' : m.kind);
    if (Object.keys(mine).length) c.blue = joinSide(c.blue, mine);
    if (!set) {
      if (!tutorial) c.red = hub.registry.get('commander').quickRival(m, seed) ?? c.red;
      return c;
    }
    c.red = rivalSide(set.rival);
    if (m.kind !== 'elite') c.blue = { ...c.blue, luck: -1 };
    return c;
  }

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
