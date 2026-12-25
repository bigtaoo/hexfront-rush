// The one-time rewards added up: everything a player can ever get once. econGuard.test.ts holds the
// sum under a cap; whoever fills a table is counted at once, since the tables are read through
// econTables.ts.

import { STAGE_COUNT, STAGES_PER_CHAPTER } from '../../src/app/campaign';
import { COMMANDER_MAX } from '../../src/app/meta/core/economy/commander';
import { SYSTEM_LEVEL, type SystemId } from '../../src/app/meta/core/systems';
import { KING } from '../../src/app/meta/core/tierTable';
import type { Gift } from './econGift';
import { SOURCES, T, type Source, type TableId } from './econTables';

export interface Pot { key: string; name: string; system: SystemId; gifts: Gift[] }

const stages = (t: { clear(c: number, boss: boolean): Gift[]; events(c: number): Gift[]; par(c: number): Gift[] }): Gift[] =>
  Array.from({ length: STAGE_COUNT }, (_, id) => {
    const c = Math.floor(id / STAGES_PER_CHAPTER);
    return [...t.clear(c, id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1), ...t.events(c), ...t.par(c)];
  }).flat();
const upTo = (from: number, to: number, f: (n: number) => Gift[]): Gift[] => Array.from({ length: to - from + 1 }, (_, i) => f(from + i)).flat();

/** Every one-time source. The old player's welcome pays the campaign's goals they hold (the same
 *  pot, not another one) and experience. What is bought once is in BOUGHT, under a cap of its own. */
export const POTS: readonly Pot[] = [
  { key: 'tutorial', name: '教学局', system: 'rewards', gifts: [...T.rewards.tutorial] },
  { key: 'normal', name: '战役普通（首通和两颗星）', system: 'rewards', gifts: stages(T.rewards.campaign.normal) },
  { key: 'hard', name: '战役困难', system: 'rewards', gifts: stages(T.rewards.campaign.hard) },
  { key: 'road', name: '等级之路 2–60 级', system: 'commander', gifts: upTo(2, COMMANDER_MAX, T.commander.road) },
  { key: 'tierRoad', name: '段位首达', system: 'arena', gifts: upTo(1, KING, T.arena.road) },
  { key: 'achieve', name: '成就', system: 'tasks', gifts: T.tasks.achievements.flatMap((a) => Array.from({ length: a.n }, () => a.gift).flat()) },
  { key: 'elite', name: '战役精英', system: 'elite', gifts: stages(T.elite) },
  { key: 'eggs', name: '坐骑开放时的蛋', system: 'mounts', gifts: [{ k: 'egg', n: T.mounts.first }] },
  { key: 'relic', name: '神器开放时送的一件', system: 'relics', gifts: [{ k: 'relic', id: T.relics.first, n: 1 }] },
];

/** What can be bought once, all of it: the first pack, the two funds, each pack's doubled first. */
export const BOUGHT: readonly Pot[] = [
  { key: 'first', name: '首充', system: 'shop', gifts: [...T.shop.first.gift] },
  { key: 'growth', name: '成长基金', system: 'shop', gifts: T.shop.growth.gems.map((n) => ({ k: 'gems', n })) },
  { key: 'tier', name: '段位基金', system: 'shop', gifts: T.shop.tier.gems.map((n) => ({ k: 'gems', n })) },
  { key: 'double', name: '宝石包首购翻倍', system: 'shop', gifts: T.shop.gems.map((x) => ({ k: 'gems', n: x.gems })) },
];

/** The fields the pots above are read from. */
const ONCE: Partial<Record<TableId, readonly string[]>> = {
  rewards: ['tutorial', 'campaign'], commander: ['road'], arena: ['road'], tasks: ['achievements'], elite: ['clear', 'events', 'par'],
  shop: ['first', 'gems', 'growth', 'tier'],
};
/** Fields the game has and the simulation does not, holding rewards that come again and again (or
 *  are bought): looked at and found to be no part of the one-time pool. Written 'id.field'. */
const AGAIN: readonly string[] = [];

/** A reward somewhere in a table's field; a function is asked what it gives at 1. */
export function holdsGift(x: unknown): boolean {
  if (typeof x === 'function') {
    try {
      return holdsGift((x as (n: number, b: boolean) => unknown)(1, true));
    } catch {
      return false;
    }
  }
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  return (typeof o.k === 'string' && typeof o.n === 'number') || Object.values(o).some(holdsGift);
}

/** What in the game's own tables would slip past the cap: a line each, empty when all is counted. */
export function uncounted(sources: readonly Source[] = SOURCES): string[] {
  return sources.filter((s) => s.filled).flatMap((s) => [
    ...s.odd.map((k) => `${s.id}.${k}: another shape than the simulation reads; map it in REAL (scripts/lab/econTables.ts)`),
    ...(ONCE[s.id] ?? []).filter((k) => s.proposed.includes(k)).map((k) => `${s.id}.${k}: the table is filled but this one-time reward is not in it; map its name in REAL (scripts/lab/econTables.ts)`),
    ...s.extra.filter(([k, v]) => holdsGift(v) && !AGAIN.includes(`${s.id}.${k}`))
      .map(([k]) => `${s.id}.${k}: rewards the simulation does not know; given once: add them to POTS, else to AGAIN (scripts/lab/econOnce.ts)`),
  ]);
}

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
