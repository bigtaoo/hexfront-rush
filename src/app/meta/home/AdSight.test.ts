// An offer of a rewarded ad counts once its button is to be seen, once for each time (D651).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeNode } from '../ui/test/fakeNode';
import { fakeDom, type FakePage } from '../ui/test/fakeDom';
import { AdSight, LOOK_MS, MAX_OFFERS } from './AdSight';

let page: FakePage;
beforeEach(() => {
  vi.useFakeTimers();
  page = fakeDom();
  vi.stubGlobal('innerHeight', 640);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function rig() {
  const said: string[] = [], sight = new AdSight((p) => void said.push(p));
  let top = 300;
  const open = (id: string, sign = true) => {
    const el = new FakeNode('div'), b = new FakeNode('button'), ad = new FakeNode('span');
    ad.className = 'm-ad';
    b.append(ad);
    if (sign) el.append(b);
    Object.assign(b, { getBoundingClientRect: () => ({ top, bottom: top + 40 }) });
    page.body.append(el);
    sight.watch(id, el as unknown as HTMLElement);
    return { el, b };
  };
  return { said, open, at: (y: number) => void (top = y) };
}
const wait = (ms = LOOK_MS) => vi.advanceTimersByTime(ms);

it('counts the four placements by the panel they stand on, once a showing', () => {
  const r = rig();
  for (const id of ['idle', 'recruit', 'rewards.flip', 'mounts.eggs', 'units']) {
    const { el } = r.open(id);
    wait(LOOK_MS * 5);
    el.remove();
  }
  expect(r.said).toEqual(['idle_rush', 'free_pull', 'flip_all', 'hatch_rush']);
  r.open('idle');
  wait();
  expect(r.said).toHaveLength(5);
});

it('waits for the button: not there yet, hidden, under another panel, scrolled away', () => {
  const r = rig(), { el, b } = r.open('rewards.flip', false);
  wait();
  b.classList.add('hidden');
  el.append(b);
  wait();
  b.classList.remove('hidden');
  el.toggleAttribute('inert', true);
  wait();
  el.toggleAttribute('inert', false);
  r.at(700);
  wait();
  expect(r.said).toEqual([]);
  r.at(500);
  wait();
  expect(r.said).toEqual(['flip_all']);
});

it('stops with the panel, and keeps to its number for a session', () => {
  const r = rig(), { el } = r.open('idle', false);
  el.remove();
  wait();
  expect(vi.getTimerCount()).toBe(0);
  for (let i = 0; i < MAX_OFFERS + 5; i++) {
    r.open('idle');
    wait();
  }
  expect(r.said).toHaveLength(MAX_OFFERS);
});
