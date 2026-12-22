// The funnel's fixed vocabularies (D201): what a match is, as match_start and match_end say it, the
// ground each side holds when a match is left, which sim events are the player's flips, and which
// menu buttons menu_click names. Pure data and functions: Telemetry (telemetry.ts) sends, PageTelemetry
// (pageTelemetry.ts) and MatchEvents (events.ts) feed it.

import type { LevelTag, TrackData } from '../platform/types';
import type { SimEventType } from '../sim/types';

/** The ways into a match: the campaign (the tutorial and the hard campaign included), the daily
 *  challenge, a quick match, an online one, and the meta game's own: the arena, the expedition, the
 *  elite campaign. */
export type MatchMode = 'campaign' | 'daily' | 'quick' | 'online' | 'arena' | 'exped' | 'elite';

/** A match's mode, difficulty and place in the campaign, from its tag (telemetry.ts levelTag) and
 *  facts (matchFacts: a quick match's difficulty). The difficulty is 'normal' or 'hard' on the
 *  campaign, the quick match's level ('easy' .. 'brutal'), 'daily' on the daily challenge (one
 *  for everyone that day), 'pvp' online, and the mode's own name in the arena, the expedition and
 *  the elite campaign. chapter and stage are the campaign's numbers ('2-3': 2 and 3); the
 *  expedition's step and the elite stage are a stage without a chapter; 0 elsewhere. */
export function matchDims(tag: LevelTag, facts: TrackData = {}): { mode: MatchMode | 'other'; difficulty: string; chapter: number; stage: number } {
  const w = tag.world;
  const campaign = w === 'tutorial' || w === 'campaign' || w === 'hard';
  const own = w === 'arena' || w === 'exped' || w === 'elite';
  const mode = campaign ? 'campaign' : own || w === 'daily' || w === 'quick' || w === 'online' ? w : 'other';
  const difficulty = campaign ? (w === 'hard' ? 'hard' : 'normal') : w === 'quick' ? String(facts.difficulty ?? 'other') : w === 'online' ? 'pvp' : w;
  const [ch, st] = campaign ? tag.level.split('-') : own ? [0, tag.level] : [];
  return { mode, difficulty, chapter: Number(ch) || 0, stage: Number(st) || 0 };
}

/** The ground as the player sees it: their share of the tiles either side holds, in percent (-1
 *  when neither holds any), and both counts. */
export function tileSplit(mine: number, foe: number): TrackData {
  return { tile_pct: mine + foe > 0 ? Math.round((100 * mine) / (mine + foe)) : -1, tiles_me: mine, tiles_foe: foe };
}

/** The sim events that say a side flipped a card: a building put up, or a mystery opened. */
export const FLIP_EVENTS: ReadonlySet<SimEventType> = new Set<SimEventType>(['built', 'barracks', 'mysteryWin', 'mysteryNothing']);

/** The menu's entrances by button id, as menu_click names them. */
export const MENU_TARGETS: Readonly<Record<string, string>> = {
  playBtn: 'campaign',
  dailyBtn: 'daily',
  quickBtn: 'quick',
  onlineBtn: 'online',
  achBtn: 'achievements',
  setBtn: 'settings',
  howBtn: 'howto',
  menuBoardBtn: 'leaderboard',
};
