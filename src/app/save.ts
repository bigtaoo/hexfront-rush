import type { KeyValueStore } from '../platform/types';
import { QUALITY_MODES } from '../view/quality';
import { GOAL_ALL, SKIRMISH, SKIRMISH_STD, STAGE_COUNT } from './campaign';
import { faultReport } from '../shared/faultReport';
import { LANGS } from '../shared/i18n';
import { SLUMP_MAX } from './luckModel';
import { freshMeta, isNewer, loadMeta, overNewer, type MetaSave } from './metaSave';

// The one save: the record, whether the tutorial was played, the sound and music switches, whether
// the player shares their solo matches' replays (replayUpload.ts), the campaign's stars and best
// times (Normal and Hard), the quick match's difficulty, the daily challenge's day, streak and wins, the first-time
// hints already shown (hints.ts), the achievements (achievements.ts) and the settings (graphics
// quality, vibration, the volumes, the language, reduced motion: settings.ts), the HUD's first-time
// labels already shown (hudSeen), the losses in a row on one stage (the rival's
// relief: campaignUi.ts reliefSteps), the player's luck (luckModel.ts), and how many times the game was opened and since which day
// (telemetry.ts). Kept as JSON
// under one key in the platform's storage (localStorage on the web, Bridge on Playgama).

export const SAVE_KEY = 'hexfront_save';
/** The last stored save that could not be read, as it was (D632): one only, for a player who writes in.
 *  Nothing in the game reads it. */
export const BAD_KEY = 'hexfront_save_bad';

export interface Save extends MetaSave {
  tutorialDone: boolean;
  wins: number;
  losses: number;
  draws: number;
  /** The sound effects are off (the key is older than the music switch). */
  muted: boolean;
  musicOff: boolean;
  /** The corner speaker turned the music off with the effects and owes it back (soundSwitch.ts). */
  musicHeld: boolean;
  /** Send each solo match's replay, without anything that says who played (on by default). */
  shareReplays: boolean;
  /** Per campaign stage, the goals ever met there (campaign.ts GOAL_* bits). */
  stages: number[];
  /** Per campaign stage, the fastest win in seconds of play; 0: not won yet. */
  best: number[];
  /** The hard campaign's goals and best times, the same way. */
  hard: number[];
  hardBest: number[];
  /** The quick match's difficulty (campaign.ts SKIRMISH). */
  skirmish: number;
  /** The day (campaign.ts dayNumber) whose daily challenge dailyGoals counts; -1: none yet. */
  dailyDay: number;
  dailyGoals: number;
  /** Daily challenges won on days in a row, the last of them on streakDay. */
  streak: number;
  streakDay: number;
  /** Daily challenges won, one a day at most (the daily leaderboard). */
  dailyWins: number;
  /** hints.ts HINT_* bits: the first-time hints already shown. */
  hints: number;
  /** achievements.ts bits: the achievements earned. */
  ach: number;
  /** The graphics: view/quality.ts QUALITY_MODES index (0 auto, 1 high, 2 saver). */
  quality: number;
  /** Vibrate on the big moments where the device can (haptics.ts). */
  vibrate: boolean;
  /** The effects' and the music's volume sliders, in percent (settings.ts). */
  sfxVol: number;
  musicVol: number;
  /** The normal campaign stage last lost (-1: none, or it was won since), and the losses in a row
   *  there: from the second on, its rival earns less (campaignUi.ts reliefSteps). */
  lossStage: number;
  lossRun: number;
  /** Times the game was opened, this one included (telemetry.ts session). */
  sessions: number;
  /** The day (campaign.ts dayNumber) the game was first opened; -1: not yet; -2 (telemetry.ts
   *  BEFORE_COUNT): before the game counted, so not known. */
  firstDay: number;
  /** The language picked in the settings (i18n.ts LANGS); '': the platform's, as it says. */
  lang: string;
  /** Reduced motion asked for in the settings (view/motion.ts motion.setPref); the system's own
   *  wish counts whatever this says. */
  calm: boolean;
  /** Bits of the HUD's first-time labels already shown, once each (the HUD's own constants). */
  hudSeen: number;
  /** The player's luck (luckModel.ts): the slump the solo losses built, the solo wins in a row,
   *  whether the last solo match was a rout, and the day it was played (-1: none yet). */
  slump: number;
  winRun: number;
  fastLoss: boolean;
  lastDay: number;
  /** Grows with every write: of two saves of one player, the one further on (otherTab.ts). */
  rev: number;
}


export const freshSave = (): Save => ({
  ...freshMeta(),
  tutorialDone: false, wins: 0, losses: 0, draws: 0, muted: false, musicOff: false, musicHeld: false, shareReplays: true,
  stages: [], best: [], hard: [], hardBest: [], skirmish: SKIRMISH_STD, dailyDay: -1, dailyGoals: 0, streak: 0, streakDay: -1,
  dailyWins: 0, hints: 0, ach: 0, quality: 0, vibrate: true, sfxVol: 100, musicVol: 100,
  lossStage: -1, lossRun: 0, sessions: 0, firstDay: -1, lang: '', calm: false, hudSeen: 0,
  slump: 0, winRun: 0, fastLoss: false, lastDay: -1, rev: 0,
});

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const intIn = (v: unknown, lo: number, hi: number, std: number): number => (Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : std);
const goals = (v: unknown): number[] => (Array.isArray(v) ? v.slice(0, STAGE_COUNT).map((g) => intIn(g, 0, GOAL_ALL, 0)) : []);
const times = (v: unknown): number[] => (Array.isArray(v) ? v.slice(0, STAGE_COUNT).map(count) : []);
const bits = (v: unknown): number => intIn(v, 0, 0x3fffffff, 0);

/** Per store, the save of a later version it held when it was last read (metaSave.ts isNewer). */
const newer = new WeakMap<KeyValueStore, Record<string, unknown>>();

/** The stored save is a later version's: nothing this session does to its meta is kept (D635), so
 *  nothing may be sold for real money in it. */
export const metaReadOnly = (store: KeyValueStore): boolean => newer.has(store);

/** The stored save as an object; null when there is none, or none that can be read: that one is put
 *  aside first, for the next write goes over it. */
function read(store: KeyValueStore): Record<string, unknown> | null {
  const text = store.getItem(SAVE_KEY);
  if (!text) return null;
  let raw: unknown, why = 'shape';
  try {
    raw = JSON.parse(text);
  } catch {
    why = 'json';
  }
  if (raw === null) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  faultReport.report('save_reset', `${why} ${Math.ceil(text.length / 1000)} kB`);
  try {
    store.setItem(BAD_KEY, text);
  } catch {
    /* the game starts all the same */
  }
  return null;
}

/** The stored save, field by field: a missing, corrupt or foreign value falls back to the default. */
export function loadSave(store: KeyValueStore): Save {
  const r = read(store);
  newer.delete(store);
  if (!r) return freshSave();
  if (isNewer(r)) {
    newer.set(store, r);
    faultReport.report('save_newer', String(r.metaV));
  }
  const muted = r.muted === true, streak = count(r.streak);
  return {
    ...loadMeta(r),
    tutorialDone: r.tutorialDone === true, wins: count(r.wins), losses: count(r.losses), draws: count(r.draws), muted,
    // a save from before the music switch: its one switch silenced both
    musicOff: typeof r.musicOff === 'boolean' ? r.musicOff : muted,
    musicHeld: r.musicHeld === true,
    shareReplays: r.shareReplays !== false, stages: goals(r.stages), best: times(r.best), hard: goals(r.hard), hardBest: times(r.hardBest), skirmish: intIn(r.skirmish, 0, SKIRMISH.length - 1, SKIRMISH_STD),
    dailyDay: intIn(r.dailyDay, -1, 1e7, -1), dailyGoals: intIn(r.dailyGoals, 0, GOAL_ALL, 0), streak, streakDay: intIn(r.streakDay, -1, 1e7, -1),
    // a save from before the count: the streak is a floor for it
    dailyWins: Math.max(count(r.dailyWins), streak), hints: bits(r.hints), ach: bits(r.ach),
    quality: intIn(r.quality, 0, QUALITY_MODES.length - 1, 0), vibrate: r.vibrate !== false,
    sfxVol: intIn(r.sfxVol, 0, 100, 100), musicVol: intIn(r.musicVol, 0, 100, 100),
    lossStage: intIn(r.lossStage, -1, STAGE_COUNT - 1, -1), lossRun: intIn(r.lossRun, 0, 1e6, 0),
    sessions: count(r.sessions), firstDay: intIn(r.firstDay, -2, 1e7, -1),
    lang: typeof r.lang === 'string' && (LANGS as readonly string[]).includes(r.lang) ? r.lang : '', calm: r.calm === true, hudSeen: bits(r.hudSeen),
    slump: intIn(r.slump, 0, SLUMP_MAX, 0), winRun: intIn(r.winRun, 0, 1e6, 0), fastLoss: r.fastLoss === true, lastDay: intIn(r.lastDay, -1, 1e7, -1), rev: count(r.rev),
  };
}

export function persist(store: KeyValueStore, save: Save): void {
  save.rev++;
  const was = newer.get(store);
  store.setItem(SAVE_KEY, JSON.stringify(was ? overNewer(was, save) : save));
}
