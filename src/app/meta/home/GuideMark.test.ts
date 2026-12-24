import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom } from '../ui/test/fakeDom';
import { FakeNode } from '../ui/test/fakeNode';
import { GuideMark } from './GuideMark';

/** An element that stands from `top` to `top + h`. */
function box(cls: string, top: number, h: number): FakeNode {
  const e = new FakeNode('div');
  e.className = cls;
  return Object.assign(e, {
    getBoundingClientRect: () => ({ left: 0, right: 360, width: 360, top, bottom: top + h, height: h }),
    getClientRects: () => [1],
  });
}

let host: FakeNode, list: FakeNode;
beforeEach(() => {
  host = box('', 0, 640);
  fakeDom().body.append(host);
  list = box('scroll', 60, 500);
  host.append(list);
});
afterEach(() => vi.unstubAllGlobals());

const mark = (at: FakeNode) => new GuideMark(host as unknown as HTMLElement, () => at as unknown as HTMLElement, () => 'say', () => undefined);

describe('a guide on a thing in a list', () => {
  it('stands while the thing is in sight, at the list\'s edge too', () => {
    for (const top of [60, 300, 35, 525]) {
      const at = box('', top, 60);
      list.append(at);
      expect([top, mark(at).target === (at as unknown)]).toEqual([top, true]);
    }
  });

  it('has nothing to stand on once the thing is rolled out of the list, over the bar above or under the one below', () => {
    for (const top of [-20, 20, 540, 700]) {
      const at = box('', top, 60);
      list.append(at);
      expect([top, mark(at).target, mark(at).place()]).toEqual([top, null, false]);
    }
  });

  it('does not ask for a list where there is none', () => {
    const at = box('', 700, 60);
    host.append(at);
    expect(mark(at).target).toBe(at);
  });
});
