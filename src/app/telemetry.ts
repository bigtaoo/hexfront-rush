// The funnel telemetry (D155): what the platform cannot see on its own. Bridge already counts the
// loads, game_ready, the level messages, the ads, the sessions and the 30 s / 60 s marks; this adds
// where in the first match a player stops and how each match ends:
//
//   match_start         every solo or online match as it begins, with its mode, difficulty and
//                       place in the campaign (funnel.ts matchDims, D201)
//   tutorial_step       each step of the first match's tutorial as it comes up (tutorial.ts); from
//                       the second on, whether the one before ended with its action done or gave way
//   tutorial_step_end   that step ended: done, gave way or skipped, and its seconds on screen (D202)
//   tutorial_completed  the tutorial is over: its steps ran out (and how the last one ended), or the
//                       match ended first; with the steps done and the wall-clock seconds it took
//   tutorial_skip       the tutorial's match was left before its steps ran out (D202)
//   match_end           every solo or online match, also one left before its end (outcome quit,
//                       the reason how: menu, restart, replay, fault, dropped, D203); with its mode,
//                       difficulty, chapter and stage, and the ground each side held (tile_pct);
//                       a solo one also says the stars this match earned, whether the head start
//                       was on, the rival's skill and income as played, the relief steps
//                       (campaignUi.ts), the player's session number and days since their first,
//                       and a quick match's difficulty; the tutorial also hold_sec, the seconds of
//                       its opening hold (D181), which duration_sec and every match_sec include
//   brief_open          a stage's or the daily challenge's brief was opened
//   brief_back          that brief was left by its back button, without playing (seconds on it)
//   first_tap           the first touch or click of the page's life, and on which screen
//   audio_open          what opening the audio cost, once a page: building the chain at boot and
//                       the first gesture's unlock, in ms (audioTiming.ts, D344)
//   gpu_warm            an atlas page went up to the GPU: the upload call's ms, the ms until the
//                       GPU was through with it, and on which screen (gpuWarm.ts, D345)
//   pause_stale         a host's or an ad's pause outlived what it was for and a press ended it
//                       (pauseState.ts, D185); pause_hint: the words that say so came up (D347)
//   page_hidden         the page went to the background: the exit event, with where it was (in a
//                       match also its mode and the ground held; in the home its page and the panel
//                       on top)
//   page_back           the page came back after a page_hidden (D204): a page_hidden without one
//                       is a player who never came back
//   first_flip/first_win  a new player's first card flipped and first match won (milestones.ts, D205)
//   menu_click          an entrance on the menu was clicked (funnel.ts MENU_TARGETS, D206)
//   mastery_up          a counted match raised codex entries' mastery tiers (meta.ts, D306): how
//                       many, how many to 2 and to 3, the tiers now, and the highest one raised
//   reward_unlock       a counted match unlocked a look: its kind (banner, theme, title, paint),
//                       which one, by stars or mastery, and at how many (one event each)
//
// The meta game's (meta/core, META-DEV-PLAN.md section 4.3; none while META_LEVEL is 0), sent by
// the core or by the system each is about, always through metaEvent, which adds to each what is known
// of the player: session, days, commander, payer (playerFacts.ts, D654). The whole table of them, with
// the fields and how many go in a session, is docs/meta/fix/0.12.5/telemetry.md:
//
//   reward_grant / spend  goods given and paid, {from | to, per kind how much} (wallet.ts)
//   purchase              paid for and given, {id, cents, first} (till.ts)
//   unit_up / build_up    a troop or a building went up a level
//   pull                  cards were pulled, from which pool and how
//   idle_claim            the mine cart was emptied, and how full it was
//   arena_end             an arena match's points and tier
//   exped_step            a fight of the expedition ended
//   task_chest            an activity chest was opened
//   offer_show / offer_buy  a limited offer came up / was taken
//   talent_up / talent_reset  a point went into a talent / all were taken back
//   skin_worn / skin_up / set_done  a skin went on or off / got a star / a set of pieces is whole
//   mount_merge / mount_hatch  two mounts were made one / one came out of its egg
//   panel_open / page_turn  a panel opened, a page of the home turned to (home/PanelTele.ts, D647)
//   guide_show / guide_end  a pointing hand came up / what became of it (home/HomeGuide.ts, D653)
//   system_unlock / commander_up  a system opened / the commander's level (home/GateTele.ts, D649)
//   home_ready / home_leave  the home's first draw / the end of a visit to it (home/HomeTele.ts, D650)
//
// With it on, match_end also says the player's commander level, power, small tier and whether
// they ever paid (MetaHub.facts).
//
// The page's start and first minute are told by classes of their own, sent outside the match's
// budget (D347-D349): ready_sent (readySignal.ts), first_frame / seen_3s / seen_10s /
// first_pointer (openingWatch.ts), frame_stall / frame_resume (frameGap.ts), early_beat
// (earlyBeat.ts) and load_stage (loadMarks.ts).
//
// While a match is open it sends at most MATCH_CAP of these (match_start and match_end always go), so
// a match that loops on something cannot flood the platform; none is sent per frame. The progress
// events are sent as a match is counted, before its match_end, so they count against that budget,
// and at most MAX_PROGRESS of them go in one match.
//
// Event names are fixed; what varies goes in the data, short values only. Nothing in it names or
// traces a player: no id, no URL, no stack, no free text. js_error (faultTele.ts, D648) is the one that
// carries words, those of an error, with whatever could be the player's taken out (faultText.ts). The frame times go out separately
// (perfSample.ts, performance_sample). The page's own listeners (first_tap, page_hidden, the faults
// for performance_sample) are wired by PageTelemetry (pageTelemetry.ts).

import type { LevelTag, TrackData } from '../platform/types';
import { TICK_RATE } from '../sim/fixed';
import { SKIRMISH_LEVELS, dayNumber, goalsMet, stageLabel, starCount } from './campaign';
import { reliefSteps, stageOf, type MatchKind } from './campaignUi';
import type { Save } from './save';
import type { ConfigInput } from '../sim/setup';
import { matchDims, tileSplit } from './funnel';
import type { Milestones } from './milestones';
import { BEFORE_COUNT, daysSince } from './playerFacts';
import { GAME_VERSION } from '../shared/version';

export { BEFORE_COUNT, GAME_VERSION };

/** What each tutorial step asks for, by its index (tutorial.ts). */
export const TUTORIAL_STEPS = ['mine', 'barracks', 'event', 'win'] as const;
/** At most this many page_hidden a page's life: a tab flipped back and forth does not flood. */
export const MAX_HIDDEN = 12;
/** At most this many events while one match is open, besides its match_start and match_end. */
export const MATCH_CAP = 40;
/** At most this many mastery_up and reward_unlock together in one match (D306). */
export const MAX_PROGRESS = 4;
/** At most this many menu_click a page's life. */
export const MAX_MENU = 40;
/** At most this many meta events wait for the player's facts while the page starts. */
export const MAX_EARLY = 20;

/** How a match was left before its end: the menu, a restart (pause menu), a replay opened over it,
 *  the fault guard sending the game to the menu, an online match the relay dropped. */
export type QuitVia = 'menu' | 'restart' | 'replay' | 'fault' | 'dropped';

/** An online match's tag: one world, no stages. */
export const ONLINE_TAG: LevelTag = { world: 'online', level: '0' };

/** A solo match's world and level: the tutorial (the first stage, first time) on its own, then
 *  the campaign or the hard campaign by stage ('1-3'), the daily challenge and the quick match
 *  (level '0': the tag also goes to the platform's level messages, so it keeps D155's values; a
 *  quick match's difficulty is in its match_end, matchFacts); the expedition's fights and the elite
 *  stages by their number, from 1. */
export function levelTag(m: MatchKind, tutorial = false): LevelTag {
  if (m.kind === 'stage') return { world: tutorial ? 'tutorial' : m.hard ? 'hard' : 'campaign', level: stageLabel(m.id) };
  if (m.kind === 'exped') return { world: m.kind, level: String(m.step + 1) };
  if (m.kind === 'elite') return { world: m.kind, level: String(m.id + 1) };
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
    luck: config.blue?.luck ?? -1,
    session: save.sessions,
    days: daysSince(save, now),
  };
}

/** The stars a match earns as it ends (won or not): its stage's goals met, none for a quick one. */
export function matchStars(m: MatchKind, stats: { taken(team: number): number; eventsTotal: number }, me: number, secs: () => number): (won: boolean) => number {
  const st = stageOf(m);
  return (won) => (st ? starCount(goalsMet(won, stats.taken(me), stats.eventsTotal, secs(), st.par)) : 0);
}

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
export const matchSecs = (eng: { elapsed(): number }) => (): number => Math.floor(eng.elapsed() / TICK_RATE);

export type Outcome = 'won' | 'lost' | 'draw';

interface Open {
  tag: LevelTag;
  secs: () => number;
  facts: TrackData;
  stars: (won: boolean) => number;
  /** Seconds the opening hold has lasted (EngineConfig.hold), for a match that has one. */
  held?: () => number;
  /** When it began (clock ms), and the events sent while it is open. */
  at: number;
  sent: number;
  /** The progress events sent in it (MAX_PROGRESS). */
  prog: number;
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
  /** The tutorial step on screen since this match second, and the steps whose action was done. */
  private stepAt = 0;
  private stepsDone = 0;
  /** When the page went to the background (clock ms) after a page_hidden; -1: it is not. */
  private away = -1;
  private menus = 0;
  /** The tiles the player and their rival hold now (PageTelemetry sets it), for the ground fields. */
  tiles: (() => [number, number] | null) | null = null;
  private facts: (() => TrackData) | null = null;
  private readonly early: Array<readonly [string, TrackData]> = [];
  /** The new player's firsts (PageTelemetry sets it once the save is there). */
  milestones: Milestones | null = null;

  constructor(
    private readonly send: (name: string, data: TrackData) => void,
    /** Milliseconds since the page opened. */
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** A match begins (its tag goes with level_started). One still open was left unfinished: a
   *  restart from the pause menu. `facts` and `stars` go with its match_end (matchFacts,
   *  matchStars); an online match has neither. `held`: the opening hold's seconds so far, for a
   *  match that has one (the tutorial), sent as hold_sec. */
  start(tag: LevelTag, secs: () => number, facts: TrackData = {}, stars: (won: boolean) => number = () => 0, held?: () => number): LevelTag {
    this.quit('restart');
    this.brief = null;
    this.open = { tag, secs, facts, stars, ...(held ? { held } : {}), at: this.clock(), sent: 0, prog: 0 };
    this.step = -1;
    this.tutDone = false;
    this.ended = null;
    this.stepsDone = 0;
    const session = facts.session;
    this.send('match_start', { world: tag.world, level: tag.level, ...matchDims(tag, facts), ...(session === undefined ? {} : { session }), game_version: GAME_VERSION });
    return tag;
  }

  /** The match came to its result; its tag, for level_completed or level_failed (none when no
   *  match was open: a replay). */
  end(outcome: Outcome, reason: string): LevelTag | undefined {
    const o = this.open;
    if (!o) return undefined;
    this.open = null;
    this.matchEnd(o, outcome, reason);
    if (outcome === 'won') this.milestones?.win({ world: o.tag.world, level: o.tag.level, mode: matchDims(o.tag, o.facts).mode, duration_sec: o.secs() });
    return o.tag;
  }

  /** Facts the open match learnt while it ran (its luck_help), sent with its match_end. */
  note(facts: TrackData): void {
    if (this.open) this.open.facts = { ...this.open.facts, ...facts };
  }

  /** The match was left before its end, `via` how; nothing when none is open. The tutorial's match
   *  left before its steps ran out is also a tutorial_skip: the tutorial has no skip button, so
   *  leaving it is how a player skips it. */
  quit(via: QuitVia = 'menu'): void {
    const o = this.open;
    if (!o) return;
    if (o.tag.world === 'tutorial' && !this.tutDone) {
      this.tutDone = true;
      this.emit('tutorial_skip', { step_index: this.step, step_id: TUTORIAL_STEPS[this.step] ?? 'none', match_sec: o.secs(), wall_sec: this.wall(o), via });
    }
    this.open = null;
    this.matchEnd(o, 'quit', via);
  }

  /** The player flipped a card (events.ts): a new player's first goes out once (milestones.ts).
   *  Only in a match of theirs: a replay or the menu's demo has none open. */
  flipped(): void {
    const o = this.open;
    if (o && this.milestones) this.milestones.flip({ world: o.tag.world, level: o.tag.level, match_sec: o.secs(), sec: this.sec() });
  }

  /** An entrance on the menu was clicked (funnel.ts MENU_TARGETS), from `screen`. */
  menu(target: string, screen: string, session: number): void {
    if (this.menus >= MAX_MENU) return;
    this.menus++;
    this.send('menu_click', { target, screen, session, sec: this.sec() });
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
    this.stepAt = this.secs();
    this.emit('tutorial_step', { step_index: step, step_id: TUTORIAL_STEPS[step] ?? 'other', match_sec: this.secs(), ...this.how('prev') });
  }

  /** The tutorial step on screen ends: `done` its action was taken, (false) it gave way to a
   *  player playing their own way, or 'skipped': it had nothing to show (step 2 with no map event
   *  left). Said with the next tutorial_step, or the tutorial_completed. */
  stepEnd(done: boolean | 'skipped'): void {
    this.ended = done;
    if (done === true) this.stepsDone++;
    const how = done === 'skipped' ? 'skipped' : done ? 'done' : 'gave_way';
    this.emit('tutorial_step_end', { step_index: this.step, step_id: TUTORIAL_STEPS[this.step] ?? 'other', how, step_sec: Math.max(0, this.secs() - this.stepAt) });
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
    const o = this.open;
    this.emit('tutorial_completed', { how, last_step: this.step, match_sec: this.secs(), ...this.how('last'), steps_done: this.stepsDone, wall_sec: o ? this.wall(o) : -1 });
  }

  /** A touch or click anywhere; only the page's first goes out. */
  tap(screen: string): void {
    if (this.tapped) return;
    this.tapped = true;
    this.send('first_tap', { screen, sec: this.sec() });
  }

  /** The audio was opened by the page's first gesture (audioTiming.ts): what each part took. */
  audioOpen(data: TrackData): void {
    this.emit('audio_open', { ...data, sec: this.sec(), game_version: GAME_VERSION });
  }

  /** An atlas page went up to the GPU (gpuWarm.ts, D345): the upload call's ms and the ms until the
   *  GPU was through with it, on which screen. */
  gpuWarm(page: number, uploadMs: number, settleMs: number, screen: string): void {
    this.emit('gpu_warm', { page, upload_ms: uploadMs, settle_ms: settleMs, screen, sec: this.sec(), game_version: GAME_VERSION });
  }

  /** A pause of the host's or an ad's outlived what it was for, `heldSec` in: a press reached
   *  the board while it was on (PauseState.wake, D185). */
  stalePause(source: 'host' | 'ad', heldSec: number): void {
    this.emit('pause_stale', { source, held_sec: heldSec, match_sec: this.secs(), sec: this.sec() });
  }

  /** The page went to the background, on `screen`; `tutorialStep` -1 outside the tutorial; `home`: the
   *  home's page that is up and the panel on top, '' for none (D650). */
  hidden(screen: string, tutorialStep: number, home = { page: '', panel: '' }): void {
    if (this.hides >= MAX_HIDDEN || this.away >= 0) return;
    this.hides++;
    this.away = this.clock();
    const o = this.open;
    this.emit('page_hidden', {
      screen,
      world: o?.tag.world ?? 'none',
      level: o?.tag.level ?? '0',
      ...(o ? { mode: matchDims(o.tag, o.facts).mode, ...this.ground() } : {}),
      match_sec: this.secs(),
      tutorial_step: tutorialStep,
      tapped: this.tapped,
      sec: this.sec(),
      page: home.page,
      panel: home.panel,
    });
  }

  /** The page is in front again: page_back, once for each page_hidden that went out. */
  shown(screen: string): void {
    if (this.away < 0) return;
    const away = Math.round((this.clock() - this.away) / 1000);
    this.away = -1;
    this.emit('page_back', { screen, away_sec: away, match_sec: this.secs(), sec: this.sec() });
  }

  /** The long game's progress as a match is counted (meta.ts bank): mastery_up or reward_unlock,
   *  at most MAX_PROGRESS a match and within its budget; none outside a match. */
  progress(name: 'mastery_up' | 'reward_unlock', data: TrackData): void {
    const o = this.open;
    if (!o || o.prog++ >= MAX_PROGRESS) return;
    this.emit(name, { ...data, game_version: GAME_VERSION });
  }

  /** One of the meta game's events (the header's list), within the open match's budget, with the
   *  player's facts. Until they are known it waits: a purchase restored as the page starts. */
  metaEvent(name: string, data: TrackData): void {
    if (this.facts) this.emit(name, { ...this.facts(), ...data, game_version: GAME_VERSION });
    else if (this.early.length < MAX_EARLY) this.early.push([name, data]);
  }

  /** The player's facts (playerFacts.ts), set by PageTelemetry once this session is counted; what
   *  waited for them goes out. */
  set who(facts: () => TrackData) {
    this.facts = facts;
    for (const [name, data] of this.early.splice(0)) this.metaEvent(name, data);
  }

  /** Sends `name`, within the open match's budget (MATCH_CAP); outside a match, always. */
  private emit(name: string, data: TrackData): void {
    const o = this.open;
    if (o && o.sent++ >= MATCH_CAP) return;
    this.send(name, data);
  }

  /** The ground fields, while the tiles can be counted (none before PageTelemetry wires them). */
  private ground(): TrackData {
    const t = this.tiles?.();
    return t ? tileSplit(t[0], t[1]) : {};
  }

  /** Seconds on the wall clock since `o` began (pauses and the background included). */
  private wall(o: Open): number {
    return Math.round((this.clock() - o.at) / 1000);
  }

  private secs(): number {
    return this.open?.secs() ?? -1;
  }

  private sec(): number {
    return Math.round(this.clock() / 1000);
  }

  private matchEnd(o: Open, outcome: Outcome | 'quit', reason: string): void {
    const stars = outcome === 'quit' ? 0 : o.stars(outcome === 'won');
    const dims = matchDims(o.tag, o.facts);
    this.send('match_end', { world: o.tag.world, level: o.tag.level, outcome, reason, duration_sec: o.secs(), ...(o.held ? { hold_sec: o.held() } : {}), game_version: GAME_VERSION, stars, ...dims, ...this.ground(), ...o.facts });
  }
}
