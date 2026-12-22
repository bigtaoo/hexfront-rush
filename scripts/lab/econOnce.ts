// The one-time rewards added up: everything a player can ever get once. econGuard.test.ts holds the
// sum under a cap; whoever fills a table is counted at once, since the tables are read through
// econTables.ts.

import { STAGE_COUNT, STAGES_PER_CHAPTER } from '../../src/app/campaign';
import { COMMANDER_MAX } from '../../src/app/meta/core/economy/commander';
import { SYSTEM_LEVEL, type SystemId } from '../../src/app/meta/core/systems';
import { KING } from '../../src/app/meta/core/tierTable';
import type { Gift } from './econGift';
import { T } from './econTables';

export interface Pot { key: string; name: string; system: SystemId; gifts: Gift[] }

const stages = (t: { clear(c: number, boss: boolean): Gift[]; events(c: number): Gift[]; par(c: number): Gift[] }): Gift[] =>
  Array.from({ length: STAGE_COUNT }, (_, id) => {
    const c = Math.floor(id / STAGES_PER_CHAPTER);
    return [...t.clear(c, id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1), ...t.events(c), ...t.par(c)];
  }).flat();
const upTo = (from: number, to: number, f: (n: number) => Gift[]): Gift[] => Array.from({ length: to - from + 1 }, (_, i) => f(from + i)).flat();

/** Every one-time source. The old player's welcome pays the campaign's goals they hold (the same
 *  pot, not another one) and experience; paid funds and packs are bought, so not in here. */
export const POTS: readonly Pot[] = [
  { key: 'tutorial', name: '教学局', system: 'rewards', gifts: [...T.rewards.tutorial] },
  { key: 'normal', name: '战役普通（首通和两颗星）', system: 'rewards', gifts: stages(T.rewards.campaign.normal) },
  { key: 'hard', name: '战役困难', system: 'rewards', gifts: stages(T.rewards.campaign.hard) },
  { key: 'road', name: '等级之路 2–60 级', system: 'commander', gifts: upTo(2, COMMANDER_MAX, T.commander.road) },
  { key: 'tierRoad', name: '段位首达', system: 'arena', gifts: upTo(1, KING, T.arena.road) },
  { key: 'achieve', name: '成就', system: 'tasks', gifts: T.tasks.achievements.flatMap((a) => Array.from({ length: a.n }, () => a.gift).flat()) },
  { key: 'elite', name: '战役精英', system: 'elite', gifts: stages(T.elite) },
];

/** What a list of gifts adds up to, by kind (cards by rarity: card0 to card3, cardAny). */
export function sumUp(gifts: readonly Gift[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of gifts) {
    const k = x.k === 'card' ? `card${x.rar ?? 'Any'}` : x.k;
    out[k] = (out[k] ?? 0) + x.n;
  }
  return out;
}

/** The pots there are at a release, together. */
export const allOnce = (release = 5): Record<string, number> => sumUp(POTS.filter((p) => SYSTEM_LEVEL[p.system] <= release).flatMap((p) => p.gifts));

/** What one troop of each kind and the four buildings cost from the first to the last level: what
 *  the pool is measured against. */
export function costToTop(): { crowns: number; plans: number; cards: number[] } {
  const sum = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0);
  const kinds = [2, 3, 3, 2];
  const u = T.units;
  return {
    crowns: kinds.reduce((n, k) => n + k * sum(u.crowns), 0) + 4 * sum(T.city.crowns),
    plans: 4 * sum(T.city.plans),
    cards: kinds.map((k, r) => k * sum(u.cards[r]!)),
  };
}

export function onceTable(): string {
  const keys = ['crowns', 'gems', 'ticket', 'plans', 'card0', 'card1', 'card2', 'card3', 'shard', 'breakcard'];
  const line = (name: string, s: Record<string, number>): string => `| ${name} | ${keys.map((k) => s[k] ?? '').join(' | ')} |`;
  const top = costToTop();
  return [
    '| 来源 | 王冠 | 宝石 | 招募券 | 图纸 | 普通卡 | 稀有卡 | 史诗卡 | 传说卡 | 圣物碎片 | 突破卡 |', '|---|---|---|---|---|---|---|---|---|---|---|',
    ...POTS.map((p) => line(p.name, sumUp(p.gifts))), line('**合计**', allOnce()),
    `| 升满全部兵种和建筑要 | ${top.crowns} | | | ${top.plans} | ${top.cards.join(' | ')} | | |`,
  ].join('\n');
}
