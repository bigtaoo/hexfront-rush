// The campaign, the quick match's difficulties and the daily challenge: what each one sets up
// (a seed and the two sides' setups, sim/setup.ts) and how it is scored. Plain data and pure
// functions: scripts/campaign.ts plays every stage AI-vs-AI to calibrate the table.
//
// Six chapters of seven stages, each on its own fixed map (the seed: the same cards every time,
// so a stage can be learnt), each chapter on one theme and around one idea, the seventh stage of
// each a boss. Stars: winning, taking at least half the map's chests and camps, winning within
// the par time. (Not the castle's hp: the side that wins hardly ever takes a hit, scripts/campaign.ts.)
// A stage keeps every goal ever met (a bit each), so they can be won one run at a time. The next
// stage opens when this one is won.

import type { ConfigInput, SideSetup } from '../sim/setup';
import type { ThemeKey } from '../sim/map';

export interface Stage {
  seed: number;
  /** The rival's setup (red, the AI); its skill must be given (the standard is the best AI). */
  rival: Partial<SideSetup> & { skill: number };
  /** The player's setup, when it is not the standard one. */
  you?: Partial<SideSetup>;
  /** Seconds before the siege, when it is not the standard 6:00. */
  siege?: number;
  /** Seconds the match may last, when it is not the standard one (setup.ts stdLimit: four
   *  minutes past the siege, at most 8:00); then the tiles decide. */
  limit?: number;
  /** Seconds: winning within this earns the third star. */
  par: number;
  /** The hard campaign's income multiplier, when the global one does not fit this map
   *  (see hardStage). Only a handful of stages need it. */
  hardMul?: number;
}

export interface Chapter {
  key: string;
  theme: ThemeKey;
  stages: readonly Stage[];
}

export const GOAL_WIN = 1, GOAL_EVENTS = 2, GOAL_PAR = 4, GOAL_ALL = 7;
export const STAGES_PER_CHAPTER = 7;

const R = (skill: number, rest: Partial<SideSetup> = {}) => ({ skill, ...rest });

export const CHAPTERS: readonly Chapter[] = [
  {
    // first steps: a beginner rival on a short purse, then a novice one
    key: 'greenfield', theme: 'meadow', stages: [
      // 1-1 is the tutorial's match, and it starts the player on 110 gold, not 60: enough for the
      // gold mine and the barracks the tutorial asks for one after the other (50 + 50), where 60
      // bought the mine and left the barracks lesson waiting on income. Measured with the stand-in
      // on the stage's map and 127 others (n = 128 each): the weakest one (skill 0) won 76% -> 95%,
      // its median win 160 s -> 117 s; skill 1 84% -> 94%, 154 s -> 124 s; skill 3 98% -> 98%,
      // 104 s -> 95 s. More gold (130, 160) won no more often for skill 0 and 1.
      { seed: 2, you: { gold: 110 }, rival: R(0, { castle: 60, income: 65 }), par: 165 },
      // 1-2's rival is under 100 (85, and 90 since D333): at 100 it was the cliff of the chapter for
      // a new player, the weakest stand-in winning 54% here after 100% on 1-1 and 69% on 1-3 (skill
      // 1: 94 / 71 / 81).
      // At 85 (n = 48 per cell): skill 0 54% -> 83%, skill 1 71% -> 79%, skill 3 98% -> 98%, so the
      // calibration table's figure for 1-2 (the standard stand-in) does not move.
      { seed: 101, rival: R(0, { income: 90 }), par: 150 },
      { seed: 150, rival: R(0, { style: 4, income: 90 }), par: 150 },
      { seed: 185, rival: R(1, { income: 85 }), par: 210 },
      { seed: 1104, rival: R(1, { style: 1, income: 80 }), par: 330 },
      { seed: 1129, rival: R(1, { income: 90 }), par: 165 },
      { seed: 1144, rival: R(2, { style: 2, income: 85 }), par: 225 },
    ],
  },
  {
    // gold rush: both sides start rich, so the first minute is a race to spend well
    key: 'sunscorch', theme: 'desert', stages: [
      { seed: 6012, rival: R(1, { gold: 200, income: 90 }), you: { gold: 200 }, par: 450 },
      { seed: 6045, rival: R(1, { gold: 250, style: 4, income: 95 }), you: { gold: 250 }, par: 195 },
      { seed: 6091, rival: R(2, { income: 85 }), par: 300 },
      { seed: 143, rival: R(2, { gold: 300, style: 1, income: 85 }), you: { gold: 300 }, par: 375 },
      { seed: 6171, rival: R(2, { barracks: 1, style: 2, income: 90 }), par: 285 },
      { seed: 6190, rival: R(2, { gold: 300, style: 4, income: 85 }), you: { gold: 150 }, par: 240 },
      { seed: 6221, rival: R(3, { gold: 400, income: 80 }), you: { gold: 400 }, par: 345 },
    ],
  },
  {
    // blitz: the siege comes early, so buildings fall fast and the troop cap rises soon
    key: 'frostmarch', theme: 'snow', stages: [
      { seed: 11011, rival: R(2, { income: 90 }), siege: 240, par: 270 },
      { seed: 11029, rival: R(2, { style: 2, income: 95 }), siege: 180, par: 270 },
      { seed: 11067, rival: R(2, { income: 85 }), siege: 240, par: 300 },
      { seed: 11112, rival: R(3, { income: 90 }), siege: 180, par: 270 },
      { seed: 11132, rival: R(3, { style: 2, barracks: 1, income: 95 }), siege: 150, par: 255 },
      { seed: 11147, rival: R(3, { style: 3, towers: 1, income: 85 }), siege: 120, par: 300 },
      { seed: 11190, rival: R(3, { barracks: 2, style: 1, income: 100 }), siege: 180, par: 240 },
    ],
  },
  {
    // fortresses: towers and a stronger castle; it pays to break through rather than trade
    key: 'stonewall', theme: 'meadow', stages: [
      { seed: 276, rival: R(3, { style: 3, towers: 1, castle: 130, income: 95 }), par: 345 },
      { seed: 16053, rival: R(3, { style: 3, towers: 2, castle: 150, income: 85 }), par: 300 },
      { seed: 16083, rival: R(3, { towers: 2, castle: 150, income: 90 }), par: 450 },
      { seed: 16107, rival: R(3, { style: 3, towers: 3, castle: 200, income: 90 }), par: 330 },
      { seed: 16128, rival: R(3, { style: 1, towers: 2, castle: 150, income: 95 }), par: 390 },
      { seed: 16146, rival: R(3, { style: 3, towers: 3, castle: 200, income: 90 }), par: 315 },
      { seed: 16174, rival: R(3, { style: 3, towers: 3, castle: 250, barracks: 2, income: 90 }), par: 315 },
    ],
  },
  {
    // warlords: the rival starts with an army
    key: 'warlords', theme: 'desert', stages: [
      { seed: 227, rival: R(3, { style: 2, barracks: 1, income: 105 }), par: 450 },
      { seed: 255, rival: R(3, { style: 2, income: 95 }), par: 270 },
      { seed: 21106, rival: R(3, { style: 2, barracks: 2, income: 100 }), par: 450 },
      { seed: 21121, rival: R(3, { style: 4, gold: 200, income: 95 }), par: 240 },
      { seed: 21175, rival: R(3, { style: 2, barracks: 2, income: 100 }), par: 330 },
      { seed: 21219, rival: R(3, { style: 1, income: 110 }), par: 390 },
      { seed: 21258, rival: R(3, { style: 2, barracks: 3, income: 110 }), par: 330 },
    ],
  },
  {
    // the last front: everything at once
    key: 'lastfront', theme: 'snow', stages: [
      { seed: 206, rival: R(3, { style: 1, towers: 1, income: 105 }), par: 255 },
      { seed: 26067, rival: R(3, { barracks: 1, income: 110 }), siege: 240, par: 285 },
      { seed: 26071, rival: R(3, { style: 4, gold: 200, income: 105 }), par: 285 },
      { seed: 26112, rival: R(3, { style: 1, barracks: 2, income: 110 }), par: 300 },
      { seed: 26177, rival: R(3, { style: 2, barracks: 3, gold: 200, income: 100 }), par: 450 },
      { seed: 26205, rival: R(3, { style: 1, barracks: 3, castle: 150, towers: 2, income: 110 }), par: 270 },
      { seed: 26218, rival: R(3, { style: 1, barracks: 3, castle: 200, towers: 2, income: 120 }), par: 450 },
    ],
  },
];

export const STAGE_COUNT = CHAPTERS.length * STAGES_PER_CHAPTER;

export function stageAt(id: number): Stage {
  return CHAPTERS[Math.floor(id / STAGES_PER_CHAPTER)]!.stages[id % STAGES_PER_CHAPTER]!;
}

// ---------------- the hard campaign ----------------

/** The hard campaign: the same 42 stages and maps, the rival one skill up and with HARD_INCOME
 *  more income; a rival already at the top skill (most of chapters 3-6) has no skill left to gain,
 *  so the income alone must do the work and it gets HARD_INCOME_TOP instead. The two are tuned
 *  apart because they are not the same lever: a skill step is worth far more than a tenth of income,
 *  so the group that cannot take the step needs *less* income than intuition says, not more.
 *  Calibrated (`HARD=1 npm run campaign -- 32`, engine v16): the bot wins about 15-27 points less
 *  often than on Normal, chapter by chapter. Re-checked at engine v24 (no more musters, D148): the
 *  top group still sat 17 points under, but the skill step had grown in worth -- with troops going
 *  in as they are trained, a sharper rival wastes fewer of them -- and the other group sat 29 under,
 *  so its income came down from 1.15 to 1.08 (1.10 read 22, 1.05 read 13). A map that answers the
 *  multipliers so steeply that it falls off the band on its own may carry a softer per-stage hardMul.
 *  At engine v25 (map events taken from the next tile, D166) none does: the two that had one (5-1
 *  1.05, 6-7 1.07) had gone soft, 8 and 2 points under Normal at n=48, and read 12 and 10 under at
 *  the global 1.12. At engine v34 (the side behind earns more, castle included, and holds more
 *  troops, D225) the old 1.08 / 1.12 read only 10-15 under: an income edge buys less when the
 *  side it pushes back is paid to come back. 1.15 / 1.20 reads 15-23 (1.22 / 1.28: 22-29), D226.
 *  At engine v41 (the lower skills spaced out, D332) the skill step grew again and 1.15 / 1.20 read
 *  22-29 under; 1.08 / 1.15 reads 15-23 (n = 96 a stage), D333.
 *  Its stars and best times are kept apart (Save.hard, Save.hardBest); a hard stage opens once it
 *  is won on Normal and the hard one before it is won. */
export const HARD_INCOME = 1.08;
export const HARD_INCOME_TOP = 1.15;
export function hardStage(st: Stage): Stage {
  const r = st.rival;
  const top = r.skill >= 3;
  const mul = st.hardMul ?? (top ? HARD_INCOME_TOP : HARD_INCOME);
  return { ...st, rival: { ...r, skill: Math.min(3, r.skill + 1), income: Math.round((r.income ?? 100) * mul) } };
}

/** Hard stage id is open: won on Normal, and the first one or the hard one before it is won. */
export const hardOpen = (normal: readonly number[], hard: readonly number[], id: number): boolean =>
  ((normal[id] ?? 0) & GOAL_WIN) !== 0 && (id === 0 || ((hard[id - 1] ?? 0) & GOAL_WIN) !== 0);

// ---------------- the elite campaign ----------------

/** What the elite campaign sets per stage, by id: the power of the loadout its rival brings, and the
 *  par time. Measured, not reckoned (`npm run campaigntune -- elite own`, docs/meta/elite.md): with
 *  this loadout the stand-in of the stage's recommended power wins 45 to 60% of its matches on the
 *  stage's own map, the one the player gets (D613). A loadout is a fixed set of troops, and a few
 *  percent more is another set: check a stage again after changing its number. A third number holds the
 *  rival's income at that, the troops making up for it: for a stage where one percent of income more
 *  or less is the whole match, and no loadout comes out even without (D613). */
export const ELITE: readonly { loadout: number; par: number; income?: number }[] = ([
  [1180, 450], [1310, 285], [1320, 390], [1340, 165], [1520, 180], [1280, 270], [1560, 225],
  [1430, 225], [1200, 330, 94], [1240, 210], [1290, 210], [1310, 240], [1260, 315], [1490, 450],
  [1690, 210], [1320, 225], [1460, 450], [1440, 225], [2160, 165], [1520, 270], [2350, 150],
  [1930, 435], [1370, 255], [1610, 240], [1260, 345], [1470, 285], [2220, 300], [1300, 345],
  [1840, 225], [1630, 195], [1850, 210], [1530, 165], [1660, 255], [2090, 255], [1890, 450],
  [1980, 450], [2050, 450], [1960, 330], [1860, 450], [2000, 180], [2050, 315], [1950, 210],
] as readonly (readonly [number, number, number?])[]).map(([loadout, par, income]) => ({ loadout, par, income }));

/** The elite campaign: the same 42 stages and maps, and a rival who brings a loadout as the player
 *  does. A stage keeps its idea (the style, the gold, the barracks, the towers, a stronger castle,
 *  the siege, what the player is given); the rival's skill, its income and a weak castle were how
 *  the first two difficulties are tuned, and here the loadout is, so those are the standard's. */
export function eliteStage(id: number): Stage {
  const st = stageAt(id);
  const { income: _income, castle, ...rest } = st.rival;
  return { ...st, par: ELITE[id]!.par, rival: { ...rest, ...(castle !== undefined && castle > 100 ? { castle } : {}), skill: 3 } };
}

/** Elite stage id is open: won on Hard (which is won in order). */
export const eliteOpen = (hard: readonly number[], id: number): boolean => ((hard[id] ?? 0) & GOAL_WIN) !== 0;

/** "3-5": chapter and stage, from 1. */
export const stageLabel = (id: number): string => `${Math.floor(id / STAGES_PER_CHAPTER) + 1}-${(id % STAGES_PER_CHAPTER) + 1}`;

/** The player is blue, the AI red. */
export function stageConfig(st: Stage): ConfigInput {
  return { seed: st.seed, aiBlue: false, aiRed: true, blue: st.you ?? {}, red: st.rival, siege: st.siege, limit: st.limit };
}

/** The second star: the map events (chests and camps) the player took are at least half of
 *  those on the map (every map has EVENTS_ON_MAP). Going out of the way for them is a choice:
 *  the stand-in, which does not, gets it in 7-30% of its wins, and it pulls against the par. */
export const EVENTS_ON_MAP = 8;
export const eventsGoal = (taken: number, total: number): boolean => taken * 2 >= total;

/** The goals a match met (GOAL_* bits): none when it was not won. */
export function goalsMet(won: boolean, taken: number, total: number, secs: number, par: number): number {
  if (!won) return 0;
  return GOAL_WIN | (eventsGoal(taken, total) ? GOAL_EVENTS : 0) | (secs <= par ? GOAL_PAR : 0);
}

export const starCount = (goals: number): number => (goals & 1) + ((goals >> 1) & 1) + ((goals >> 2) & 1);
/** Every star the campaign's stages won (the leaderboard's score). */
export const totalStars = (goals: readonly number[]): number => goals.reduce((n, g) => n + starCount(g ?? 0), 0);

/** Stage id is open: the first one, or the one before it is won. */
export const stageOpen = (goals: readonly number[], id: number): boolean => id === 0 || ((goals[id - 1] ?? 0) & GOAL_WIN) !== 0;

/** The furthest open stage (where the campaign button leads). */
export function nextStage(goals: readonly number[]): number {
  let id = 0;
  while (id + 1 < STAGE_COUNT && stageOpen(goals, id + 1)) id++;
  // the first open stage not yet won, else the last open one
  for (let i = 0; i <= id; i++) if (!((goals[i] ?? 0) & GOAL_WIN)) return i;
  return id;
}

export function chapterStars(goals: readonly number[], ch: number): number {
  let n = 0;
  for (let i = 0; i < STAGES_PER_CHAPTER; i++) n += starCount(goals[ch * STAGES_PER_CHAPTER + i] ?? 0);
  return n;
}

// ---------------- quick match ----------------

/** Easy, Normal (the standard AI, as before the campaign), Hard, Brutal. */
export const SKIRMISH: readonly (Partial<SideSetup> & { skill: number })[] = [
  R(1, { income: 85 }),
  R(3),
  R(3, { style: 1, income: 110 }),
  R(3, { style: 1, income: 125, barracks: 1 }),
];
export const SKIRMISH_STD = 1;
/** The quick match's difficulties by index, as the telemetry names them (telemetry.ts matchFacts). */
export const SKIRMISH_LEVELS = ['easy', 'normal', 'hard', 'brutal'] as const;

// ---------------- daily challenge ----------------

/** One twist per day of the week, the rival's style by the date. */
const DAILY: readonly Omit<Stage, 'seed'>[] = [
  { rival: R(3, { gold: 300 }), you: { gold: 300 }, par: 240 },
  { rival: R(3, { barracks: 1 }), you: { barracks: 1 }, par: 240 },
  { rival: R(3), siege: 150, par: 255 },
  { rival: R(3, { towers: 2, castle: 150 }), you: { towers: 2, castle: 150 }, par: 285 },
  { rival: R(3, { income: 150 }), you: { income: 150 }, par: 240 },
  { rival: R(3, { barracks: 2 }), you: { barracks: 2 }, par: 255 },
  { rival: R(3, { income: 110 }), par: 285 },
];

/** Days since 1970-01-01 (UTC) of a Date.now() value. */
export const dayNumber = (now: number): number => Math.floor(now / 86400000);

export function dailyStage(day: number): Stage {
  // a seed nobody would pick by hand, the same for everyone that day
  let h = (day * 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  const t = DAILY[day % DAILY.length]!;
  return { ...t, seed: h % 1000000000, rival: { ...t.rival, style: day % 5 } };
}
