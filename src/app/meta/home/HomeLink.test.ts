// The game's end of the home: which menu stands, what may not run behind it, and that a chunk that
// comes late or never leaves the player the old menu. (With the meta game off: homeOff.test.ts.)

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../../game';
import { homePage, played } from './test/homeRig';
import { HomeLink, WAIT_MS } from './HomeLink';
import { SETTLE_MS } from './StillBoard';

type Chunk = ConstructorParameters<typeof HomeLink>[1];

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

function rig(fetch?: () => Promise<void>) {
  const { body } = homePage();
  const screen = { show: vi.fn(), hide: vi.fn(), lesson: true, shell: { shown: true, current: 'battle', turned: null, stack: { open: vi.fn(), opened: null as ((o: object) => void) | null, top: null } } };
  const sent: [string, object][] = [];
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16));
  const chunk = vi.fn(async () => {
    await fetch?.();
    return { HomeScreen: { make: async () => screen } };
  });
  const g = {
    hub: { gate: { on: true, opened: () => [] }, bus: { on: vi.fn() }, track: (n: string, d: object) => void sent.push([n, d]) }, state: 'menu', save: played(3), mode: 'demo', newDemo: vi.fn(),
    app: { canvas: Object.assign(new EventTarget(), { width: 360, height: 640 }) },
    renderer: { cam: { cam: { x: 1, y: 2 }, scale: 1 } },
  };
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const home = new HomeLink(g as unknown as Game, chunk as unknown as Chunk);
  return { g, home, chunk, screen, sent, newHome: () => body.classList.contains('newHome') };
}
const never = () => new Promise<void>(() => {});

describe('the new home as the menu', () => {
  it('comes up with the menu and goes with everything else', async () => {
    const r = rig();
    r.home.wire();
    r.home.shown('menu');
    expect(r.newHome()).toBe(true);
    await wait();
    expect(r.screen.show).toHaveBeenCalledTimes(1);
    for (const to of ['brief', null, 'result', 'settings', 'campaign'] as const) {
      r.home.shown(to);
      expect(r.screen.hide).toHaveBeenLastCalledWith(to);
      r.home.shown('menu');
    }
    expect(r.screen.show).toHaveBeenCalledTimes(6);
    expect(r.chunk).toHaveBeenCalledTimes(1);
    expect(r.g.newDemo).not.toHaveBeenCalled();
  });

  it('has its telemetry told when the menu is come to, stands and is left', async () => {
    const r = rig();
    r.home.wire();
    expect(r.home.where).toEqual({ page: '', panel: '' });
    r.home.shown('menu');
    await wait(5000);
    r.screen.shell.stack.opened!({ id: 'recruit', from: '', ms: 2 });
    expect(r.home.where).toEqual({ page: 'battle', panel: '' });
    // shown again where it stands is no new visit
    r.home.shown('menu');
    await wait(1000);
    r.home.shown('brief');
    expect(r.sent).toEqual([
      ['home_ready', { ms: expect.any(Number), fallback: false }],
      ['panel_open', { id: 'recruit', via: 'battle', ms: 2 }],
      ['home_leave', { to: 'brief', sec: 6, long: expect.any(Number), longest: expect.any(Number) }],
    ]);
  });

  it('has the next stage\'s field behind it, no match, and stops drawing it', async () => {
    const r = rig();
    r.home.shown('menu');
    await wait();
    expect(r.home.scene()).toMatchObject({ aiBlue: false });
    expect(r.home.still).toBe(true);
    expect(r.home.asleep).toBe(false);
    await wait(SETTLE_MS + 100);
    expect(r.home.asleep).toBe(true);
    // a match is never still
    r.g.mode = 'solo';
    expect([r.home.still, r.home.asleep]).toEqual([false, false]);
  });

  it('knows a brief that was opened from it from one opened on the map', async () => {
    const r = rig();
    r.home.shown('menu');
    await wait();
    r.home.shown('brief');
    expect(r.home.briefed).toBe(true);
    r.home.shown('brief');
    expect(r.home.briefed).toBe(true);
    r.home.shown('campaign');
    r.home.shown('brief');
    expect(r.home.briefed).toBe(false);
  });

  it('opens a panel over the results, with the pages away', async () => {
    const r = rig();
    r.home.shown('result');
    expect(await r.home.open('rewards.flip', 7)).toBe(true);
    expect(r.screen.shell.stack.open).toHaveBeenCalledWith('rewards.flip', 7);
    expect(r.screen.show).not.toHaveBeenCalled();
  });
});

describe('the home that does not come', () => {
  it('is told of as the old menu standing in', async () => {
    const r = rig(never);
    r.home.wire();
    r.home.shown('menu');
    await wait(WAIT_MS + 100);
    r.home.shown('brief');
    expect(r.sent).toEqual([['home_ready', { ms: WAIT_MS + 32, fallback: true }]]);
  });

  it('failed: the old menu with its demo match, and another try the next time', async () => {
    let bad = true;
    const scenes: unknown[] = [];
    const r = rig(async () => {
      if (bad) throw new Error('offline');
    });
    r.home.shown('menu');
    await wait();
    expect([r.newHome(), r.home.live, r.home.still, r.home.scene()]).toEqual([false, false, false, null]);
    expect(r.g.newDemo).toHaveBeenCalledTimes(1);
    expect(r.home.lesson).toBe(false);
    expect(await r.home.open('home.career')).toBe(false);
    bad = false;
    r.home.shown('brief');
    // the old menu's match plays on behind the panels opened from it
    expect([r.g.newDemo.mock.calls.length, r.home.still]).toEqual([1, false]);
    r.g.newDemo.mockImplementation(() => void scenes.push(r.home.scene()));
    r.home.shown('menu');
    // the board is laid anew at once, with the next stage's field: not the match where it had got to
    expect(scenes).toEqual([expect.objectContaining({ aiBlue: false })]);
    await wait();
    expect(r.newHome()).toBe(true);
    expect(r.screen.show).toHaveBeenCalledTimes(1);
  });

  it('too slow: the old menu, which is not taken from under the player when it does come', async () => {
    let come = (): void => {};
    const r = rig(() => new Promise<void>((f) => (come = f)));
    r.home.shown('menu');
    await wait(WAIT_MS - 1);
    expect(r.newHome()).toBe(true);
    await wait(1);
    expect(r.newHome()).toBe(false);
    expect(r.g.newDemo).toHaveBeenCalledTimes(1);
    come();
    await wait();
    expect(r.screen.show).not.toHaveBeenCalled();
    expect(r.newHome()).toBe(false);
    r.home.shown('campaign');
    r.home.shown('menu');
    expect(r.newHome()).toBe(true);
    expect(r.screen.show).toHaveBeenCalledTimes(1);
  });

  it('left while it is on its way: nothing changes under the match', async () => {
    const r = rig(never);
    r.home.shown('menu');
    r.home.shown(null);
    await wait(WAIT_MS * 2);
    expect(r.g.newDemo).not.toHaveBeenCalled();
  });

  it('holds the start only for a player who will see it, and not for ever', async () => {
    const r = rig(never), done = vi.fn();
    void r.home.ready().then(done);
    await wait(WAIT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    await wait(1);
    expect(done).toHaveBeenCalled();
    const first = rig(never), at = vi.fn();
    first.g.save.tutorialDone = false;
    void first.home.ready().then(at);
    await wait();
    expect(at).toHaveBeenCalled();
    expect(first.chunk).not.toHaveBeenCalled();
  });
});
