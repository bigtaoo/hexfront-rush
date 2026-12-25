// What a tier is called and which badge it wears: the arena's words are the only ones the meta game
// has for it (D553), so they are held to here for everybody who borrows them.

import { beforeAll, describe, expect, it } from 'vitest';
import { KING } from '../core/tierTable';
import { M, metaLang } from './MetaLang';
import { bigName, tierIcon, tierName } from './tierFace';

beforeAll(() => metaLang.load());
const TABLES = import.meta.glob<{ default: Record<string, string> }>('../arena/lang/*.ts', { eager: true });
const BIG = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'king'];

describe('a tier', () => {
  it('is the big one and a numeral counting down to I, the king\'s without', () => {
    expect([0, 1, 2, 3, 14, KING].map(tierName)).toEqual([
      `${M('arena.bronze')} III`, `${M('arena.bronze')} II`, `${M('arena.bronze')} I`, `${M('arena.silver')} III`, `${M('arena.diamond')} I`, M('arena.king'),
    ]);
    expect([3, 6, KING].map(bigName)).toEqual([M('arena.silver'), M('arena.gold'), M('arena.king')]);
  });

  it('out of a save that is wrong is the nearest there is', () => {
    expect([tierName(-1), tierName(99), bigName(99)]).toEqual([tierName(0), tierName(KING), bigName(KING)]);
  });

  it('has a badge of its own for every small tier', () => {
    const all = Array.from({ length: KING + 1 }, (_, r) => tierIcon(r));
    expect(new Set(all).size).toBe(KING + 1);
    for (const name of all) expect(name).toMatch(/^tier_/);
  });

  it('has six different words in every language', () => {
    const tables = Object.entries(TABLES);
    expect(tables).toHaveLength(13);
    for (const [path, t] of tables) expect(new Set(BIG.map((b) => t.default[`arena.${b}`] || path)).size, path).toBe(6);
  });
});
