// The power in the bar over the pages: it grows in sight of the player, not under a panel.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from './test/fakeDom';
import { FakeNode } from './test/fakeNode';
import { TopBar } from './TopBar';

let plays: Array<{ el: FakeNode; onfinish?: () => void }>;
beforeEach(() => {
  fakeDom();
  plays = [];
  Object.assign(FakeNode.prototype, { animate(this: FakeNode) { return plays[plays.push({ el: this }) - 1]; } });
});
afterEach(() => {
  delete (FakeNode.prototype as { animate?: unknown }).animate;
  vi.unstubAllGlobals();
});

function up() {
  const bar = new TopBar(() => undefined), e = node(bar.el);
  bar.set({ power: 0 });
  return { bar, n: (): string => e.querySelector('.m-powerN')!.textContent, more: (): string[] => e.querySelectorAll('.m-powerUp').map((x) => x.textContent) };
}

describe('the power at the top', () => {
  it('is written as it is the first time, and hops with what it grew by after that', () => {
    const { bar, n, more } = up();
    bar.set({ power: 500 });
    expect([n(), more(), plays.length]).toEqual(['500', [], 0]);
    bar.set({ power: 540 });
    expect([n(), more(), plays.length]).toEqual(['540', ['+40'], 2]);
    plays[1]!.onfinish!();
    expect(more()).toEqual([]);
    bar.set({ power: 520 });
    expect([n(), more(), plays.length]).toEqual(['520', [], 2]);
  });

  it('waits while a panel is over it, and then shows all of it at once', () => {
    const { bar, n, more } = up();
    bar.set({ power: 500 });
    bar.hold(true);
    bar.set({ power: 540 });
    bar.set({ power: 600 });
    expect([n(), more()]).toEqual(['500', []]);
    bar.hold(false);
    expect([n(), more()]).toEqual(['600', ['+100']]);
  });
});

describe('the purse', () => {
  it('has a way to more where it is given one', () => {
    const bar = new TopBar(() => undefined), e = node(bar.el), onMore = vi.fn();
    const gems = (more?: () => void) => bar.set({ pills: [{ icon: 'rw_gems', value: 5, name: 'Gems', onMore: more }] });
    gems();
    expect(e.querySelector('.m-plus')).toBeNull();
    gems(onMore);
    e.querySelector('.m-pill')!.click();
    expect(onMore).toHaveBeenCalledTimes(1);
  });
});
