import { describe, expect, it } from 'vitest';
import { differ, fullToken, joinTokens, purchaseToken, sameToken, surelySame } from './purchaseToken';

describe('the name of a purchase', () => {
  it('holds what the host gives of its two names', () => {
    expect([purchaseToken('o1', 'x1'), purchaseToken('o1', undefined), purchaseToken(7, ''), purchaseToken(undefined, 'x1')]).toEqual(['o1|x1', 'o1', '7', '|x1']);
    expect([purchaseToken(undefined, undefined), purchaseToken('', null), purchaseToken({}, [])]).toEqual([undefined, undefined, undefined]);
    expect(purchaseToken('a|b', 'c')).toBe('a%7Cb|c');
  });

  it('is of one purchase when a part is shared and none differs', () => {
    for (const [a, b] of [['o1|x1', 'o1|x1'], ['o1|x1', 'o1'], ['o1|x1', '|x1'], ['o1', 'o1']] as const) expect([sameToken(a, b), sameToken(b, a)]).toEqual([true, true]);
    for (const [a, b] of [['o|x1', 'o|x2'], ['o1', 'o2'], ['o1|x', 'o2|x'], ['o1', '|x1'], ['gems_1', 'o1|x1'], ['', '|x1']] as const) expect([sameToken(a, b), sameToken(b, a)]).toEqual([false, false]);
  });

  it('two may be the same, are the same for certain, or are not', () => {
    const table = [
      ['o|x', 'o|x', 'may sure'], ['o|x', 'o', 'may'], ['o|x', '|x', 'may sure'], ['o', 'o', 'may'],
      ['o|x', 'o|y', 'differ'], ['o|x', 'n|x', 'differ'], ['o', 'n', 'differ'], ['o', '|x', ''],
    ] as const;
    for (const [a, b, is] of table) {
      for (const [l, r] of [[a, b], [b, a]] as const) {
        expect([sameToken(l, r) && 'may', surelySame(l, r) && 'sure', differ(l, r) && 'differ'].filter(Boolean).join(' '), `${l} ${r}`).toBe(is);
      }
    }
  });

  it('is made whole of two halves', () => {
    expect([joinTokens('o', '|x'), joinTokens('|x', 'o'), joinTokens('o', 'o'), joinTokens('o|x', 'o')]).toEqual(['o|x', 'o|x', 'o', 'o|x']);
    expect(['o|x', 'o', '|x'].map(fullToken)).toEqual([true, false, false]);
  });
});
