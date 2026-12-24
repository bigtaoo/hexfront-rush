import { describe, expect, it } from 'vitest';
import { purchaseToken, sameToken } from './purchaseToken';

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
});
