// The one timer of the meta screens: who keeps it running, and when it stands.

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SecondClock } from './SecondClock';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function rig() {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const see = (hidden: boolean): void => {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  return { clock: new SecondClock(doc as unknown as Document), see };
}

it('tells everybody each second, by one timer, for as long as somebody listens', () => {
  const { clock } = rig(), a = vi.fn(), b = vi.fn();
  expect(vi.getTimerCount()).toBe(0);
  const stops = [clock.each(a), clock.each(b)];
  expect([vi.getTimerCount(), a.mock.calls.length]).toEqual([1, 0]);
  vi.advanceTimersByTime(3000);
  expect([a.mock.calls.length, b.mock.calls.length]).toEqual([3, 3]);
  stops[0]!();
  vi.advanceTimersByTime(1000);
  expect([a.mock.calls.length, b.mock.calls.length, vi.getTimerCount()]).toEqual([3, 4, 1]);
  stops[1]!();
  expect(vi.getTimerCount()).toBe(0);
});

it('stands while the page is out of sight or the screens are down, and says so at once when it goes on', () => {
  const { clock, see } = rig(), f = vi.fn();
  clock.each(f);
  for (const [stand, go] of [[() => see(true), () => see(false)], [() => clock.show(false), () => clock.show(true)]] as const) {
    f.mockClear();
    stand();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(f).not.toHaveBeenCalled();
    go();
    expect([f.mock.calls.length, vi.getTimerCount()]).toEqual([1, 1]);
    vi.advanceTimersByTime(1000);
    expect(f).toHaveBeenCalledTimes(2);
  }
  see(true);
  clock.show(false);
  see(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('does not tell one that another has just ended', () => {
  const { clock } = rig(), b = vi.fn();
  let stop = (): void => {};
  clock.each(() => stop());
  stop = clock.each(b);
  vi.advanceTimersByTime(1000);
  expect(b).not.toHaveBeenCalled();
});
