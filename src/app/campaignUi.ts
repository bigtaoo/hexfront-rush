// The campaign's screens (index.html): the chapter map with its stages and stars, the brief
// before a stage or the daily challenge (what is different there and the three goals), the menu's
// quick match difficulty and daily button, and the results' stars. What a match is (a stage, a
// quick match, the daily challenge) and what its result earns is decided here; game.ts runs it.

import { makeConfig, STD_LIMIT, STD_SIEGE, sideSetup, type ConfigInput, type SideSetup } from '../sim/setup';
import {
  CHAPTERS, EVENTS_ON_MAP, GOAL_EVENTS, GOAL_PAR, GOAL_WIN, SKIRMISH, STAGE_COUNT, STAGES_PER_CHAPTER, chapterStars, dailyStage, dayNumber, eliteOpen, eliteStage, goalsMet,
  hardOpen, hardStage, nextStage, stageAt, stageConfig, stageLabel, stageOpen, starCount, totalStars, type Stage,
} from './campaign';
import { ACHIEVEMENTS, achCount } from './achievements';
import { $ } from './dom';
import { LuckModel } from './luckModel';
import { markStage, placeBoth, placeMine } from './meta/commander/powerMarks';
import { fillRivalCard, rivalStyle } from './rival';
import { T } from '../shared/i18n';
import type { Board, ScoreRow } from '../platform/types';
import type { Save } from './save';
import type { Status } from '../view/hud';

/** A campaign stage (hard: the hard campaign's), a quick match, the day's challenge, or one of the
 *  meta game's: the arena, the expedition's fight number `step`, the elite stage `id`. Those three
 *  are launched with their rival (MatchLaunch.meta); without one they are played as a quick match. */
export type MatchKind =
  | { kind: 'stage'; id: number; hard?: boolean } | { kind: 'quick' } | { kind: 'daily'; day: number }
  | { kind: 'arena' } | { kind: 'exped'; step: number } | { kind: 'elite'; id: number };
/** The matches with a brief, three goals and a head start: a stage, the daily challenge, an elite stage. */
export type BriefKind = Extract<MatchKind, { kind: 'stage' | 'daily' | 'elite' }>;
export const hasBrief = (m: MatchKind): m is BriefKind => m.kind === 'stage' || m.kind === 'daily' || m.kind === 'elite';

/** The matches played once each, whose result stands: no restart, no second go from the results. */
export const playedOnce = (m: MatchKind): m is Extract<MatchKind, { kind: 'exped' }> => m.kind === 'exped';
/** The matches lost by leaving them: the pause menu offers no restart. */
export const leavingLoses = (m: MatchKind): boolean => playedOnce(m) || m.kind === 'arena';

/** The campaign's goals (stars) per stage, and the best times: the normal or the hard one's. */
export const goalsOf = (save: Save, hard: boolean | undefined): number[] => (hard ? save.hard : save.stages);
export const bestOf = (save: Save, hard: boolean | undefined): number[] => (hard ? save.hardBest : save.best);
/** The best times a match's own is kept among, by stage; null: it keeps none. */
export const timesOf = (save: Save, m: MatchKind): number[] | null => (m.kind === 'stage' ? bestOf(save, m.hard) : m.kind === 'elite' ? save.meta.elite.best : null);
/** Every campaign star, Normal and Hard (the stars leaderboard). */
export const allStars = (save: Save): number => totalStars(save.stages) + totalStars(save.hard);

export const fmtTime = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The stage a match is played on: a campaign stage, the day's challenge, or none (quick). */
export function stageOf(m: MatchKind): Stage | null {
  if (m.kind === 'stage') return m.hard ? hardStage(stageAt(m.id)) : stageAt(m.id);
  if (m.kind === 'elite') return eliteStage(m.id);
  return m.kind === 'daily' ? dailyStage(m.day) : null;
}

/** The engine config for a match (the seed is only drawn for a quick match), with the player's
 *  luck for the day `today` (luckModel.ts). */
export function matchConfig(m: MatchKind, save: Save, seed: number, today = dayNumber(Date.now())): ConfigInput {
  const st = stageOf(m);
  const c: ConfigInput = st ? stageConfig(easedStage(st, reliefSteps(save, m))) : { seed, aiBlue: false, aiRed: true, red: SKIRMISH[save.skirmish] };
  return { ...c, blue: { ...c.blue, luck: LuckModel.tier(save, m, today) } };
}

/** The stage as it is played after `steps` relief steps: its rival earns that much less (the
 *  brief's income line and the engine read the same number). */
export function easedStage(st: Stage, steps: number): Stage {
  if (!steps) return st;
  return { ...st, rival: { ...st.rival, income: Math.round(sideSetup(st.rival).income * (1 - RELIEF_STEP * steps)) } };
}

/** Loss-streak relief: a normal campaign stage lost twice in a row gives its rival RELIEF_STEP
 *  less income, one step more for each further loss there, RELIEF_MAX steps at most; a win there
 *  ends it, and so does a loss on another stage (that one starts its own count). A player stuck
 *  on a stage meets a slightly weaker rival rather than the same wall again; the Hard campaign, the
 *  daily challenge and the quick match are chosen for their difficulty and keep it. Measured with
 *  the weakest stand-in (scripts/balanceMatch.ts, skill 0) on stages 1-4, 1-7, 2-4, 3-2, 3-7 and
 *  4-5, 48 maps each (288 matches a column): it won 35% against the rival as it is, 45% one step
 *  down, 59% two, 66% three. Each step is felt; the floor (76% of the stage's income) still leaves
 *  a match to win, so a stuck player gets a way through and not a walkover. */
export const RELIEF_STEP = 0.08;
export const RELIEF_MAX = 3;

/** How many relief steps `m`'s rival is down (0: none). */
export function reliefSteps(save: Save, m: MatchKind): number {
  if (m.kind !== 'stage' || m.hard || save.lossStage !== m.id) return 0;
  return Math.min(Math.max(save.lossRun - 1, 0), RELIEF_MAX);
}

/** Counts a normal stage's result towards the relief. A solo match always ends won or lost: an
 *  even split at the time limit counts as won (outcome.ts), so there is no draw to leave out. */
function noteRun(save: Save, id: number, won: boolean): void {
  if (won) {
    if (save.lossStage === id) Object.assign(save, { lossStage: -1, lossRun: 0 });
    return;
  }
  save.lossRun = save.lossStage === id ? save.lossRun + 1 : 1;
  save.lossStage = id;
}

/** What a finished match earns: the goals met this time and those met before it (the stars),
 *  saved. A quick match earns none. */
export function recordGoals(m: MatchKind, save: Save, won: boolean, taken: number, total: number, secs: number): { now: number; before: number } | null {
  const st = stageOf(m);
  if (!st || !hasBrief(m)) return null;
  const now = goalsMet(won, taken, total, secs, st.par);
  if (m.kind === 'stage' && !m.hard) noteRun(save, m.id, won);
  if (m.kind !== 'daily') {
    const goals = m.kind === 'elite' ? save.meta.elite.goals : goalsOf(save, m.hard);
    while (goals.length < m.id) goals.push(0);
    const before = goals[m.id] ?? 0;
    goals[m.id] = before | now;
    return { now, before };
  }
  if (save.dailyDay !== m.day) {
    save.dailyDay = m.day;
    save.dailyGoals = 0;
  }
  const before = save.dailyGoals;
  save.dailyGoals |= now;
  // a day already behind the last one won is a clock put back: no win of its own (D661)
  if (won && m.day > save.streakDay) {
    save.streak = save.streakDay === m.day - 1 ? save.streak + 1 : 1;
    save.streakDay = m.day;
    save.dailyWins++;
  } else if (won && save.streakDay > m.day + 1) {
    // more than a day ahead: it was won on a clock that ran fast. Left there it would hold every
    // win back until that day came, so the streak starts here; the win itself is not counted
    save.streak = 1;
    save.streakDay = m.day;
  }
  return { now, before };
}

// ---------------- what a stage changes ----------------

const pct = (v: number) => `${v > 100 ? '+' : ''}${v - 100}%`;

/** One line per way the stage differs from a standard match: the rival's skill (its style is on
 *  the rival's card, rival.ts), each side's handicaps (said once for both when they are the same), the siege. */
export function twists(st: Stage): string[] {
  const you = sideSetup(st.you), rival = sideSetup(st.rival), std = sideSetup();
  const out: string[] = [T(`tw_skill${rival.skill}`)];
  const sides = (k: keyof SideSetup, say: (who: string, v: number) => string) => {
    if (you[k] === rival[k]) {
      if (you[k] !== std[k]) out.push(say(T('whoBoth'), you[k]));
      return;
    }
    if (you[k] !== std[k]) out.push(say(T('whoYour'), you[k]));
    if (rival[k] !== std[k]) out.push(say(T('whoRival'), rival[k]));
  };
  sides('gold', (who, v) => T('tw_gold', { who, n: v }));
  sides('income', (who, v) => T('tw_income', { who, d: pct(v) }));
  sides('castle', (who, v) => T('tw_castle', { who, d: pct(v) }));
  sides('barracks', (who, v) => T('tw_barracks', { who, r: T(['r_common', 'r_rare', 'r_epic', 'r_legendary'][v]!) }));
  sides('towers', (who, v) => T(v === 1 ? 'tw_tower' : 'tw_towers', { who, n: v }));
  if ((st.siege ?? STD_SIEGE) !== STD_SIEGE) out.push(T('tw_siege', { t: fmtTime(st.siege!) }));
  // the clock the match will really run to (a set one, or the standard one, which an early siege
  // brings forward): told whenever it is not the usual 8:00, so no stage ends on a surprise
  const limit = makeConfig({ seed: 0, siege: st.siege, limit: st.limit }).limit;
  if (limit !== STD_LIMIT) out.push(T('tw_limit', { t: fmtTime(limit) }));
  return out;
}

const GOALS = [GOAL_WIN, GOAL_EVENTS, GOAL_PAR] as const;
/** A goal in words: the brief's full line, or (taken given: the results) the short one, where
 *  the chests read as the ones taken against the ones needed, like the in-match line. */
export function goalText(bit: number, st: Stage, taken: number | null = null): string {
  const need = Math.ceil(EVENTS_ON_MAP / 2);
  if (bit === GOAL_WIN) return T('goal_win');
  if (bit === GOAL_EVENTS)
    return taken === null ? T('goal_events', { n: need, t: EVENTS_ON_MAP }) : T('goal_eventsShort', { n: Math.min(taken, need), t: need });
  return T(taken === null ? 'goal_par' : 'goal_parShort', { t: fmtTime(st.par) });
}

/** A locked stage's padlock (an icon drawn here, no emoji: Playgama 4.3.2). */
const LOCK = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
/** A star as the carved gold piece (public/ui/star.webp, index.html .si); the glyph stays inside for
 *  the text, unseen. `off`: not won yet, a hollow in the wood. */
const starHtml = (off = false) => `<span class="si${off ? ' off' : ''}">★</span>`;
const starNode = (): Element => {
  const s = document.createElement('span');
  s.className = 'si';
  s.textContent = '★';
  return s;
};
const starsHtml = (goals: number) => GOALS.map((b) => starHtml(!(goals & b))).join('');

/** The in-match line on a stage or the daily challenge: the chests taken toward the second
 *  star (good news once there: view/hud.ts draws it in the leaf green) and the par; `count` is the
 *  chests' number, which pops on the HUD as it changes. None in a quick match. */
export function goalTrack(m: MatchKind, taken: number): Status | null {
  const st = stageOf(m);
  if (!st) return null;
  const n = Math.ceil(EVENTS_ON_MAP / 2);
  const a = Math.min(taken, n);
  return { text: T('goalTrack', { a, n, t: fmtTime(st.par) }), count: a, ...(taken >= n ? { tone: 'good' as const } : {}) };
}

// ---------------- the screens ----------------

/** Which menu buttons are not there yet. Before the first match the lobby is just Play, the gear
 *  and How to play: a quick match, achievements, the daily challenge and online all mean nothing
 *  to someone who has not played a match, and seven controls on the first screen is the loudest
 *  the game ever is. They come with the tutorial being done, in one go. (Online also needs a
 *  relay to talk to, and the leaderboard a platform that has one.) The difficulty is not on this
 *  list any more: it lives in the quick match's own tray, which only the quick match button opens. */
export function menuHidden(save: Save, onlineOk: boolean, boardOk = false): Record<string, boolean> {
  const first = !save.tutorialDone;
  return { quickBtn: first, achBtn: first, codexBtn: first, dailyBtn: first, onlineBtn: first || !onlineOk, menuBoardBtn: first || !boardOk };
}

/** A flame for the daily button's run of days, drawn rather than written: the lobby's font has no
 *  emoji, and a word would be one more string to translate. */
const FLAME = '<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4-3 5-3 9a3 3 0 0 0 6 0c0-1-.4-2-.4-2 2 1.4 3.4 3.6 3.4 6a6 6 0 0 1-12 0c0-5 4-7 6-13z" fill="currentColor"/></svg>';

/** The lobby's play card, its mode buttons and the difficulty inside the quick match's tray.
 *  The play card is the one green thing on the screen and it says where it goes: the word
 *  Campaign, the stage, and the chapter that stage is in. Before the tutorial it is the bare word
 *  Play, with nothing under it to explain. The daily button wears the day's stars and, while the
 *  run is still alive (won today or yesterday), the days won in a row -- which is the whole
 *  reason to come back tomorrow. */
export function updateMenu(save: Save, onlineOk: boolean, boardOk?: boolean): void {
  // whether the platform has a leaderboard does not change in a page's life: Game.toMenu says it
  // (the first menu is one), and the other ways back to the menu keep what it said
  const board = $('menuBoardBtn');
  if (boardOk !== undefined) board.dataset.ok = boardOk ? '1' : '';
  for (const [id, hide] of Object.entries(menuHidden(save, onlineOk, board.dataset.ok === '1'))) $(id).classList.toggle('hidden', hide);
  const id = nextStage(save.stages);
  const ch = Math.floor(id / STAGES_PER_CHAPTER);
  const chapter = T('chapterN', { n: ch + 1, name: T(`ch_${CHAPTERS[ch]?.key ?? ''}`) });
  $('playBtn').innerHTML = save.tutorialDone
    ? `<span class="pe">${T('campaign')}</span><span class="pn">${stageLabel(id)}</span><span class="pc">${chapter}</span>`
    : `<span class="pn">${T('play')}</span>`;
  for (const b of $('diffBtn').querySelectorAll<HTMLElement>('button')) {
    const on = Number(b.dataset.d) === save.skirmish;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  }
  const today = dayNumber(Date.now());
  const done = save.dailyDay === today ? save.dailyGoals : 0;
  const alive = save.streak > 0 && save.streakDay >= today - 1;
  const streak = alive ? `<span class="tag">${FLAME}${save.streak}</span>` : '';
  // the streak rides in the stars' row: lying down that row stands on a line of its own (index.html)
  $('dailyBtn').innerHTML = `${T('daily')} <span class="st">${starsHtml(done)}${streak}</span>`;
  const n = achCount(save.ach);
  $('achN').textContent = `${n}/${ACHIEVEMENTS.length}`;
  // the medal button's name carries its count, as the eye reads it
  $('achBtn').setAttribute('aria-label', T('aAch', { n, t: ACHIEVEMENTS.length }));
}

/** A tab row's chosen tab: lit, and said to be the selected one (index.html role="tab"). */
export function tabOn(id: string, on: boolean): void {
  const el = $(id);
  el.classList.toggle('on', on);
  el.setAttribute('aria-selected', String(on));
}

/** What the elite stages say in the campaign's screens (EliteScreens, which draws the rest). */
export interface EliteLook {
  /** The third tab's word; empty: there is no such tab. */
  tab: string;
  /** The map shows the elite stages. */
  shown: boolean;
  /** What is different there, first in the brief's list. */
  twist: string;
}

/** The chapter map: chapter ch's seven stages, open or locked, with their stars, on Normal or
 *  Hard (its tabs show once the first stage is won). `mine`: the player's power, to stand beside each
 *  stage's recommended one; 0 shows neither. `elite`: the third tab and, with it chosen, its map. */
export function showChapter(save: Save, ch: number, hard: boolean, pick: (id: number) => void, mine = 0, elite: EliteLook | null = null): void {
  const c = CHAPTERS[ch]!;
  const el = !!elite?.shown;
  const goals = el ? save.meta.elite.goals : goalsOf(save, hard);
  $('modeTabs').classList.toggle('hidden', !((save.stages[0] ?? 0) & GOAL_WIN));
  tabOn('modeNormal', !hard && !el);
  tabOn('modeHard', hard && !el);
  if (elite) {
    tabOn('modeElite', el);
    $('modeElite').textContent = elite.tab;
    $('modeElite').classList.toggle('hidden', !elite.tab);
  }
  $('chName').textContent = T('chapterN', { n: ch + 1, name: T(`ch_${c.key}`) });
  // the star gold, the count in the card's brown ink
  $('chStars').innerHTML = `${starHtml()} ${chapterStars(goals, ch)}/${STAGES_PER_CHAPTER * 3}`;
  placeMine($('chStars'), mine);
  $<HTMLButtonElement>('chPrev').disabled = ch === 0;
  $<HTMLButtonElement>('chNext').disabled = ch === CHAPTERS.length - 1;
  const grid = $('stageGrid');
  grid.textContent = '';
  grid.classList.toggle('hard', hard && !el);
  grid.classList.toggle('elite', el);
  let last: HTMLButtonElement | null = null, held = false;
  for (let s = 0; s < STAGES_PER_CHAPTER; s++) {
    const id = ch * STAGES_PER_CHAPTER + s;
    const b = document.createElement('button');
    b.className = 'stage' + (s === STAGES_PER_CHAPTER - 1 ? ' boss' : '');
    const open = el ? eliteOpen(save.hard, id) : hard ? hardOpen(save.stages, save.hard, id) : stageOpen(save.stages, id);
    b.disabled = !open;
    // a locked stage keeps its number beside the padlock, so the chapter still reads 1 to 7
    b.innerHTML = `<span class="n">${open ? '' : LOCK}${stageLabel(id)}</span><span class="st">${starsHtml(goals[id] ?? 0)}</span>`;
    // a screen reader hears the stage and its stars ("Stage 1-3, 2 of 3 stars"), not three ★
    b.setAttribute('aria-label', T('aStage', { n: stageLabel(id), s: starCount(goals[id] ?? 0) }));
    if (!el) markStage(b, id, hard, mine);
    if (open) {
      b.addEventListener('click', () => pick(id));
      if (!held) last = b;
      held ||= el && !((goals[id] ?? 0) & GOAL_WIN);
    }
    grid.appendChild(b);
  }
  // the newest open stage (on elite, where several open at once, the first not won yet): Enter plays
  // it, and a key that opens the chapter focuses it
  if (last) last.id = 'stageLast';
}

/** The leaderboard's rows (null: still loading); a row's name is the platform's, shown as text.
 *  The stars board scores in stars, the daily one in challenges won. */
export function showBoard(rows: ScoreRow[] | null, board: Board, fromMenu = false): void {
  $('boardSub').textContent = T(board === 'stars' ? 'boardSub' : 'boardSubDaily');
  tabOn('boardStars', board === 'stars');
  tabOn('boardDaily', board === 'daily');
  const list = $('boardList');
  list.textContent = '';
  const note = (key: string) => {
    const li = document.createElement('li');
    li.className = 'note';
    li.textContent = T(key);
    list.appendChild(li);
  };
  if (!rows) return note('boardLoading');
  if (!rows.length) {
    // an empty board says how to get on it, and gives the button that does
    note('boardEmpty');
    const li = document.createElement('li');
    li.className = 'note act';
    const b = document.createElement('button');
    b.className = 'btn small';
    b.textContent = T(board === 'stars' ? 'campaign' : 'daily');
    // the campaign: opened from the menu, by the menu's own button (the chapter of the next stage);
    // opened from the chapter map, by the back button, which goes back to that same chapter
    const campaign = fromMenu ? 'playBtn' : 'boardBack';
    b.addEventListener('click', () => $(board === 'stars' ? campaign : 'dailyBtn').click());
    li.appendChild(b);
    list.appendChild(li);
    return;
  }
  for (const r of rows.slice(0, 50)) {
    const li = document.createElement('li');
    const rank = document.createElement('b');
    rank.textContent = String(r.rank);
    const name = document.createElement('span');
    name.textContent = r.name || T('boardAnon');
    const score = document.createElement('i');
    if (board === 'stars') score.innerHTML = starHtml();
    score.append(board === 'stars' ? ` ${r.score}` : String(r.score));
    li.append(rank, name, score);
    list.appendChild(li);
  }
}

/** The chapter the campaign opens on: the one holding the next stage. */
export const chapterOfNext = (save: Save): number => Math.floor(nextStage(save.stages) / STAGES_PER_CHAPTER);

/** Whether a stage after `m` can be played next from the results: it exists and is open. */
export function nextOpen(m: MatchKind, save: Save): boolean {
  if (m.kind === 'elite') return m.id + 1 < STAGE_COUNT && eliteOpen(save.hard, m.id + 1);
  if (m.kind !== 'stage' || m.id + 1 >= STAGE_COUNT) return false;
  return m.hard ? hardOpen(save.stages, save.hard, m.id + 1) : stageOpen(save.stages, m.id + 1);
}

/** The brief before a stage or the daily challenge (mine, elite: as for showChapter). */
export function showBrief(save: Save, m: BriefKind, mine = 0, elite: EliteLook | null = null): void {
  const st = stageOf(m)!, staged = m.kind !== 'daily';
  const had = m.kind === 'elite' ? (save.meta.elite.goals[m.id] ?? 0) : m.kind === 'stage' ? (goalsOf(save, m.hard)[m.id] ?? 0) : save.dailyDay === m.day ? save.dailyGoals : 0;
  const boss = staged && m.id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1;
  if (staged) {
    const mode = m.kind === 'elite' ? elite?.tab : m.hard ? T('diff2') : '';
    $('briefTitle').textContent = T('stageN', { s: stageLabel(m.id) }) + (mode ? ` · ${mode}` : '') + (boss ? ` · ${T('boss')}` : '');
    $('briefSub').textContent = T(`ch_${CHAPTERS[Math.floor(m.id / STAGES_PER_CHAPTER)]!.key}`);
  } else {
    $('briefTitle').textContent = T('daily');
    $('briefSub').textContent = save.streak && save.streakDay >= m.day - 1 ? T('streak', { n: save.streak }) : T('dailyNew');
  }
  fillRivalCard($('briefRival'), rivalStyle(st), boss);
  placeBoth($('briefRival'), m.kind === 'stage' ? m.id : null, m.kind === 'stage' && !!m.hard, mine);
  // each list under a small heading (CSS draws data-h), so the twists and the goals read as two things
  $('briefTwists').dataset.h = T('briefTwists');
  $('briefGoals').dataset.h = T('briefGoals');
  // a rival eased by the relief says so first (a light line: it is a kindness, not a label)
  // (its income line then gives the eased number, the one the match will run on)
  const steps = reliefSteps(save, m);
  const relief = steps ? [T('hint_relief')] : [];
  $('briefTwists').innerHTML = [...relief, ...(m.kind === 'elite' && elite ? [elite.twist] : []), ...twists(easedStage(st, steps))].map((t) => `<li>${t}</li>`).join('');
  $('briefGoals').innerHTML = GOALS.map((b) => `<li class="${had & b ? '' : 'off'}">${goalText(b, st)}</li>`).join('');
  $('briefTip').textContent = staged ? T(`chtip_${CHAPTERS[Math.floor(m.id / STAGES_PER_CHAPTER)]!.key}`) : '';
  const best = staged ? (timesOf(save, m)![m.id] ?? 0) : 0;
  $('briefBest').textContent = best ? T('bestTime', { t: fmtTime(best) }) : '';
  $('briefBest').classList.toggle('hidden', !best);
}

export const LOSS_TIPS = 6;

/** The line under the results' stars: the campaign's end on winning its last stage, a tip
 *  (a different one each loss) on losing a stage, the daily or a quick match. */
function resultTip(m: MatchKind, won: boolean, save: Save): string {
  if (won && m.kind === 'stage' && !m.hard && m.id === STAGE_COUNT - 1) {
    const n = CHAPTERS.reduce((a, _, ch) => a + chapterStars(save.stages, ch), 0);
    return T('campaignDone', { n, t: STAGE_COUNT * GOALS.length });
  }
  return won ? '' : T(`ltip${save.losses % LOSS_TIPS}`);
}

/** The results' stars (null: a quick match, none), the next-stage button and the tip line
 *  (lost: whether the player lost, not merely failed to win; taken: the chests and camps taken). */
export function showStars(m: MatchKind, got: { now: number; before: number } | null, won: boolean, lost: boolean, save: Save, taken = 0): void {
  const tip = won || lost ? resultTip(m, won, save) : '';
  // the campaign's end names the stars won: the ★ in its words is drawn as the gold piece
  $('resTip').replaceChildren(...tip.split('★').flatMap((part, i) => (i ? [starNode(), part] : [part])));
  $('resTip').classList.toggle('hidden', !tip);
  const box = $('resStars');
  const st = stageOf(m);
  box.classList.toggle('hidden', !got || !st);
  $('nextBtn').classList.toggle('hidden', !(got && got.now & GOAL_WIN && nextOpen(m, save)));
  if (!got || !st) return;
  box.innerHTML = GOALS.map((b) => {
    const cls = got.now & b ? (got.before & b ? 'on' : 'on new') : got.before & b ? 'had' : '';
    // a star from an earlier run, not this one: a pale gold star in a gold rim that says so (index.html .had)
    const best = cls === 'had' ? `<i class="best">${T('bestBefore')}</i>` : '';
    return `<div class="${cls}"><b>★</b>${goalText(b, st, taken)}${best}</div>`;
  }).join('');
}
