// What the home says of itself: how long it took to be there, how heavy it was, where the player was
// when the page went (D650), and that it hangs on the shell and the bus.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import type { Game } from '../../game';
import type { HomeScreen } from './HomeScreen';
import { HomeTele, MAX_LEAVES } from './HomeTele';
import { played } from './test/homeRig';

beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function rig(ready: number | null = null) {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', doc);
  const r = metaRig({ save: played(1) });
  const offers: string[] = [], free: string[] = [];
  const g = { hub: r.hub, state: 'result', ads: { tele: { offer: (p: string) => offers.push(p), free: (p: string) => free.push(p) } } };
  const el = { isConnected: true, querySelectorAll: () => [] };
  const stack = { opened: null as ((o: object) => void) | null, top: null as null | { id: string; frame: { el: object } } };
  const shell = { stack, turned: null as ((p: string, ms: number) => void) | null, shown: true, current: 'city' };
  let frames: (() => void)[] = [];
  const tele = new HomeTele(g as unknown as Game, (f) => void frames.push(f), () => ready);
  tele.wire();
  const draw = (): void => {
    for (let i = 0; i < 2; i++) {
      const now = frames;
      frames = [];
      for (const f of now) f();
    }
  };
  const of = (name: string) => r.sent.filter(([n]) => n === name).map(([, d]) => d);
  return { ...r, r, tele, draw, of, shell, stack, el, offers, free, doc, screen: { shell } as unknown as HomeScreen };
}

it('says once how long the home took, from the start\'s end or from when the menu was come to', () => {
  vi.advanceTimersByTime(3000);
  const r = rig(3000);
  r.tele.came();
  vi.advanceTimersByTime(250);
  r.tele.up(false);
  expect(r.of('home_ready')).toEqual([]);
  r.draw();
  r.tele.left(null);
  r.tele.came();
  r.tele.up(false);
  r.draw();
  expect(r.of('home_ready')).toEqual([{ ms: 250, fallback: false }]);
});

it('counts from the menu when that was come to later, and says that the old one stood in', () => {
  const r = rig(10);
  vi.advanceTimersByTime(60000);
  r.tele.came();
  vi.advanceTimersByTime(8000);
  r.tele.up(true);
  r.draw();
  r.tele.left('brief');
  expect(r.of('home_ready')).toEqual([{ ms: 8000, fallback: true }]);
  // the old menu is not the home
  expect(r.of('home_leave')).toEqual([]);
});

it('does not time a home that came up on a page out of sight', () => {
  const r = rig();
  r.tele.came();
  r.doc.hidden = true;
  r.doc.dispatchEvent(new Event('visibilitychange'));
  r.tele.up(false);
  r.doc.hidden = false;
  vi.advanceTimersByTime(90000);
  r.draw();
  expect(r.of('home_ready')).toEqual([]);
});

it('says at the end of a visit how long it was and what held the page; not of one passed through', () => {
  const r = rig();
  for (let i = 0; i < MAX_LEAVES + 3; i++) {
    r.tele.came();
    r.tele.up(false);
    if (i) r.draw();
    vi.advanceTimersByTime(4000);
    r.tele.left(i === 1 ? 'brief' : null);
  }
  expect(r.of('home_leave')).toHaveLength(MAX_LEAVES);
  expect(r.of('home_leave').slice(0, 2)).toEqual([{ to: 'brief', sec: 4, long: -1, longest: -1 }, { to: 'match', sec: 4, long: -1, longest: -1 }]);
});

it('looks for what has opened each time the home is up', () => {
  const r = rig(), unlock = r.hear('unlock');
  r.save.stages[1] = r.save.stages[2] = 1;
  r.tele.came();
  r.tele.up(false);
  expect(unlock.map((e) => e.id).sort()).toEqual(['city', 'idle', 'shop']);
});

it('hangs on the shell: panels, pages, offers, and where the player is', () => {
  const r = rig();
  expect(r.tele.where).toEqual({ page: '', panel: '' });
  r.tele.hang(r.screen);
  r.stack.top = { id: 'idle', frame: { el: r.el } };
  r.stack.opened!({ id: 'idle', from: '', ms: 1 });
  r.shell.turned!('units', 2);
  expect([r.of('panel_open'), r.of('page_turn')]).toEqual([[{ id: 'idle', via: 'city', ms: 1 }], [{ page: 'units', ms: 2 }]]);
  expect(r.tele.where).toEqual({ page: 'city', panel: 'idle' });
  r.shell.shown = false;
  r.stack.opened!({ id: 'rewards.flip', from: '', ms: 1 });
  expect(r.of('panel_open').at(-1)).toEqual({ id: 'rewards.flip', via: 'result', ms: 1 });
  expect(r.tele.where).toEqual({ page: '', panel: 'idle' });
});

it('counts the month card\'s own', () => {
  const r = rig();
  r.hub.bus.emit('ad', { placement: 'idle_rush', free: false });
  r.hub.bus.emit('ad', { placement: 'flip_all', free: true });
  expect(r.free).toEqual(['flip_all']);
});
