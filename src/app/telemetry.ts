// The funnel telemetry (D155): what the platform cannot see on its own. Bridge already counts the
// loads, game_ready, the level messages, the ads, the sessions and the 30 s / 60 s marks; this adds
// where in the first match a player stops and how each match ends:
//
//   tutorial_step       each step of the first match's tutorial as it comes up (tutorial.ts)
//   tutorial_completed  the tutorial is over: its steps ran out, or the match ended first
//   match_end           every solo or online match, also one left before its end (outcome quit)
//   first_tap           the first touch or click of the page's life, and on which screen
//   page_hidden         the page went to the background: the exit event, with where it was
//
// Event names are fixed; what varies goes in the data, short values only. Nothing in it names or
// traces a player: no id, no URL, no stack, no free text. The frame times go out separately
// (perfSample.ts, performance_sample).

import type { LevelTag, TrackData } from '../platform/types';
import type { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { stageLabel } from './campaign';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';
import { PerfSampler } from './perfSample';

/** The package version without its commit ('0.5.2'): the build id is one value per commit. */
export const GAME_VERSION = (typeof __HF_BUILD__ === 'string' ? __HF_BUILD__ : 'test').split('+')[0]!;

/** What each tutorial step asks for, by its index (tutorial.ts). */
export const TUTORIAL_STEPS = ['build', 'barracks', 'event', 'win'] as const;
/** At most this many page_hidden a page's life: a tab flipped back and forth does not flood. */
export const MAX_HIDDEN = 12;

/** An online match's tag: one world, no stages. */
export const ONLINE_TAG: LevelTag = { world: 'online', level: '0' };

/** A solo match's world and level: the tutorial (the first stage, first time) on its own, then
 *  the campaign or the hard campaign by stage ('1-3'), the daily challenge and the quick match. */
export function levelTag(m: MatchKind, tutorial = false): LevelTag {
  if (m.kind === 'stage') return { world: tutorial ? 'tutorial' : m.hard ? 'hard' : 'campaign', level: stageLabel(m.id) };
  return { world: m.kind, level: '0' };
}

/** The match clock as the HUD shows it, in whole seconds (pauses do not count). */
export const matchSecs = (eng: Engine) => (): number => Math.floor(eng.elapsed() / TICK_RATE);

export type Outcome = 'won' | 'lost' | 'draw';

interface Open {
  tag: LevelTag;
  secs: () => number;
}

export class Telemetry {
  private open: Open | null = null;
  private step = -1;
  private tutDone = false;
  private tapped = false;
  private hides = 0;

  constructor(
    private readonly send: (name: string, data: TrackData) => void,
    /** Milliseconds since the page opened. */
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** A match begins (its tag goes with level_started). One still open was left unfinished: a
   *  restart from the pause menu. */
  start(tag: LevelTag, secs: () => number): LevelTag {
    this.quit();
    this.open = { tag, secs };
    this.step = -1;
    this.tutDone = false;
    return tag;
  }

  /** The match came to its result; its tag, for level_completed or level_failed (none when no
   *  match was open: a replay). */
  end(outcome: Outcome, reason: string): LevelTag | undefined {
    const o = this.open;
    if (!o) return undefined;
    this.open = null;
    this.matchEnd(o, outcome, reason);
    return o.tag;
  }

  /** The match was left before its end (the menu, a restart, a fault); nothing when none is open. */
  quit(): void {
    const o = this.open;
    if (!o) return;
    this.open = null;
    this.matchEnd(o, 'quit', 'quit');
  }

  /** The tutorial's step now; each step goes out once, when it first shows. */
  tutorial(step: number): void {
    if (step <= this.step) return;
    this.step = step;
    this.send('tutorial_step', { step_index: step, step_id: TUTORIAL_STEPS[step] ?? 'other', match_sec: this.secs() });
  }

  /** The tutorial is over: 'steps' ran out, or the 'match_end' came first. */
  tutorialDone(how: 'steps' | 'match_end'): void {
    if (this.tutDone) return;
    this.tutDone = true;
    this.send('tutorial_completed', { how, last_step: this.step, match_sec: this.secs() });
  }

  /** A touch or click anywhere; only the page's first goes out. */
  tap(screen: string): void {
    if (this.tapped) return;
    this.tapped = true;
    this.send('first_tap', { screen, sec: this.sec() });
  }

  /** The page went to the background, on `screen`; `tutorialStep` -1 outside the tutorial. */
  hidden(screen: string, tutorialStep: number): void {
    if (this.hides >= MAX_HIDDEN) return;
    this.hides++;
    const o = this.open;
    this.send('page_hidden', {
      screen,
      world: o?.tag.world ?? 'none',
      level: o?.tag.level ?? '0',
      match_sec: this.secs(),
      tutorial_step: tutorialStep,
      tapped: this.tapped,
      sec: this.sec(),
    });
  }

  private secs(): number {
    return this.open?.secs() ?? -1;
  }

  private sec(): number {
    return Math.round(this.clock() / 1000);
  }

  private matchEnd(o: Open, outcome: Outcome | 'quit', reason: string): void {
    this.send('match_end', { world: o.tag.world, level: o.tag.level, outcome, reason, duration_sec: o.secs(), game_version: GAME_VERSION });
  }
}

/** The screen the player is on, as the events name it. */
export function screenOf(g: Game): string {
  if (g.state !== 'match') return g.state;
  if (g.mode === 'watch') return 'replay';
  return g.userPause ? 'pause' : 'match';
}

/** page_hidden for the game as it stands. */
export function pageHidden(g: Game): void {
  g.tele.hidden(screenOf(g), g.tut ? g.tut.step : -1);
}

/** The page's listeners for the events above and for performance_sample. Returns the hook each
 *  drawn frame calls with its time, and the one a fault caught in a frame calls (it never reaches
 *  the window's error event: the frame loop catches it, faultGuard.ts). */
export function wireTelemetry(g: Game, fps: () => number, doc: Document = document, win: Window = window): { frame: (now: number) => void; fault: () => void } {
  const perf = new PerfSampler((data) => g.platform.track('performance_sample', data), fps, GAME_VERSION);
  win.addEventListener('error', () => perf.fault('js_error'));
  win.addEventListener('unhandledrejection', () => perf.fault('unhandled_rejection'));
  g.app.canvas.addEventListener('webglcontextlost', () => perf.fault('webgl_context_loss'));
  doc.addEventListener('pointerdown', () => g.tele.tap(screenOf(g)), { capture: true, passive: true });
  doc.addEventListener('visibilitychange', () => {
    if (!doc.hidden) return;
    perf.flush(performance.now());
    pageHidden(g);
  });
  // a match being played, by the player (not a replay), on a visible page, with nothing paused
  return {
    frame: (now) => perf.frame(now, g.state === 'match' && g.mode !== 'watch' && !g.paused && !doc.hidden),
    fault: () => perf.fault('js_error'),
  };
}
