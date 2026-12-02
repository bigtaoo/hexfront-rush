// The funnel telemetry (D155): what the platform cannot see on its own. Bridge already counts the
// loads, game_ready, the level messages, the ads, the sessions and the 30 s / 60 s marks; this adds
// where in the first match a player stops and how each match ends:
//
//   tutorial_step       each step of the first match's tutorial as it comes up (tutorial.ts); from
//                       the second on, whether the one before ended with its action done or gave way
//   tutorial_completed  the tutorial is over: its steps ran out (and how the last one ended), or the
//                       match ended first
//   match_end           every solo or online match, also one left before its end (outcome quit);
//                       a solo one also says the stars this match earned, whether the head start
//                       was on, the rival's skill and income as played, the relief steps
//                       (campaignUi.ts), the player's session number and days since their first,
//                       and a quick match's difficulty
//   brief_open          a stage's or the daily challenge's brief was opened
//   brief_back          that brief was left by its back button, without playing (seconds on it)
//   first_tap           the first touch or click of the page's life, and on which screen
//   page_hidden         the page went to the background: the exit event, with where it was
//
// Event names are fixed; what varies goes in the data, short values only. Nothing in it names or
// traces a player: no id, no URL, no stack, no free text. The frame times go out separately
// (perfSample.ts, performance_sample).

import type { LevelTag, TrackData } from '../platform/types';
import type { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { SKIRMISH_LEVELS, dayNumber, goalsMet, stageLabel, starCount } from './campaign';
import { reliefSteps, stageOf, type MatchKind } from './campaignUi';
import type { Save } from './save';
import type { ConfigInput } from '../sim/setup';
import type { Game } from './game';
import { PerfSampler } from './perfSample';

/** The package version without its commit ('0.5.2'): the build id is one value per commit. */
export const GAME_VERSION = (typeof __HF_BUILD__ === 'string' ? __HF_BUILD__ : 'test').split('+')[0]!;

/** What each tutorial step asks for, by its index (tutorial.ts). */
export const TUTORIAL_STEPS = ['mine', 'barracks', 'event', 'win'] as const;
/** At most this many page_hidden a page's life: a tab flipped back and forth does not flood. */
export const MAX_HIDDEN = 12;

/** An online match's tag: one world, no stages. */
export const ONLINE_TAG: LevelTag = { world: 'online', level: '0' };

/** A solo match's world and level: the tutorial (the first stage, first time) on its own, then
 *  the campaign or the hard campaign by stage ('1-3'), the daily challenge and the quick match
 *  (level '0': the tag also goes to the platform's level messages, so it keeps D155's values; a
 *  quick match's difficulty is in its match_end, matchFacts). */
export function levelTag(m: MatchKind, tutorial = false): LevelTag {
  if (m.kind === 'stage') return { world: tutorial ? 'tutorial' : m.hard ? 'hard' : 'campaign', level: stageLabel(m.id) };
  return { world: m.kind, level: '0' };
}

/** What a solo match_end says besides its outcome, fixed when the match starts: the head start
 *  (`headStart`: it was on), the rival as played (`config` after the relief), the relief steps, the
 *  player's session and the days since their first one (0 on the first day); a quick match also
 *  its difficulty ('easy' .. 'brutal'). */
export function matchFacts(m: MatchKind, save: Save, config: ConfigInput, headStart: boolean, now = Date.now()): TrackData {
  return {
    ...(m.kind === 'quick' ? { difficulty: SKIRMISH_LEVELS[save.skirmish] ?? 'other' } : {}),
    head_start: headStart,
    rival_skill: config.red?.skill ?? -1,
    rival_income: config.red?.income ?? 100,
    relief: reliefSteps(save, m),
    session: save.sessions,
    days: save.firstDay === BEFORE_COUNT ? -1 : save.firstDay < 0 ? 0 : Math.max(0, dayNumber(now) - save.firstDay),
  };
}

/** The stars a match earns as it ends (won or not): its stage's goals met, none for a quick one. */
export function matchStars(m: MatchKind, stats: { taken(team: number): number; eventsTotal: number }, me: number, secs: () => number): (won: boolean) => number {
  const st = stageOf(m);
  return (won) => (st ? starCount(goalsMet(won, stats.taken(me), stats.eventsTotal, secs(), st.par)) : 0);
}

/** firstDay of a player who had played before the game began counting sessions (0.5.3): their
 *  first day is not known, and their matches say days -1, never 0 as a new player's would. */
export const BEFORE_COUNT = -2;

/** Counts this page's life as a session of the player's, and their first day if it is one (a save
 *  that already holds play but no session is a player from before the count: BEFORE_COUNT). */
export function countSession(save: Save, now = Date.now()): void {
  if (save.firstDay === -1) {
    const played = save.sessions === 0 && (save.tutorialDone || save.wins + save.losses + save.draws > 0);
    save.firstDay = played ? BEFORE_COUNT : dayNumber(now);
  }
  save.sessions = Math.min(save.sessions + 1, 0x3fffffff);
}

/** The match clock as the HUD shows it, in whole seconds (pauses do not count). */
export const matchSecs = (eng: Engine) => (): number => Math.floor(eng.elapsed() / TICK_RATE);

export type Outcome = 'won' | 'lost' | 'draw';

interface Open {
  tag: LevelTag;
  secs: () => number;
  facts: TrackData;
  stars: (won: boolean) => number;
}

export class Telemetry {
  private open: Open | null = null;
  private step = -1;
  private tutDone = false;
  /** How the last tutorial step ended (stepEnd): its action done, it gave way, or it was skipped
   *  (nothing to show); null: not yet. */
  private ended: boolean | 'skipped' | null = null;
  private tapped = false;
  private hides = 0;
  /** The brief on screen and when it opened (ms), or null. */
  private brief: { tag: LevelTag; at: number } | null = null;

  constructor(
    private readonly send: (name: string, data: TrackData) => void,
    /** Milliseconds since the page opened. */
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** A match begins (its tag goes with level_started). One still open was left unfinished: a
   *  restart from the pause menu. `facts` and `stars` go with its match_end (matchFacts,
   *  matchStars); an online match has neither. */
  start(tag: LevelTag, secs: () => number, facts: TrackData = {}, stars: (won: boolean) => number = () => 0): LevelTag {
    this.quit();
    this.brief = null;
    this.open = { tag, secs, facts, stars };
    this.step = -1;
    this.tutDone = false;
    this.ended = null;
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

  /** A brief opened (a stage's or the daily challenge's). */
  briefOpen(tag: LevelTag): void {
    this.brief = { tag, at: this.clock() };
    this.send('brief_open', { world: tag.world, level: tag.level });
  }

  /** The brief was left by its back button: the player looked and did not play. */
  briefBack(): void {
    const b = this.brief;
    if (!b) return;
    this.brief = null;
    this.send('brief_back', { world: b.tag.world, level: b.tag.level, sec_on_brief: Math.round((this.clock() - b.at) / 1000) });
  }

  /** The tutorial's step now; each step goes out once, when it first shows. */
  tutorial(step: number): void {
    if (step <= this.step) return;
    this.step = step;
    this.send('tutorial_step', { step_index: step, step_id: TUTORIAL_STEPS[step] ?? 'other', match_sec: this.secs(), ...this.how('prev') });
  }

  /** The tutorial step on screen ends: `done` its action was taken, (false) it gave way to a
   *  player playing their own way, or 'skipped': it had nothing to show (step 2 with no map event
   *  left). Said with the next tutorial_step, or the tutorial_completed. */
  stepEnd(done: boolean | 'skipped'): void {
    this.ended = done;
  }

  /** The last step's end as a field, once: `<what>_done` true/false, or `<what>_skipped` for a
   *  step the player was never asked anything in (so it counts as neither). */
  private how(what: 'prev' | 'last'): TrackData {
    const e = this.ended;
    this.ended = null;
    return e === null ? {} : e === 'skipped' ? { [`${what}_skipped`]: true } : { [`${what}_done`]: e };
  }

  /** The tutorial is over: 'steps' ran out, or the 'match_end' came first. */
  tutorialDone(how: 'steps' | 'match_end'): void {
    if (this.tutDone) return;
    this.tutDone = true;
    this.send('tutorial_completed', { how, last_step: this.step, match_sec: this.secs(), ...this.how('last') });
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
    const stars = outcome === 'quit' ? 0 : o.stars(outcome === 'won');
    this.send('match_end', { world: o.tag.world, level: o.tag.level, outcome, reason, duration_sec: o.secs(), game_version: GAME_VERSION, stars, ...o.facts });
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
  countSession(g.save);
  g.persist();
  doc.getElementById('briefBack')?.addEventListener('click', () => g.tele.briefBack());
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
