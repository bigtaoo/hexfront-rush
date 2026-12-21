// game_ready with the first frame the loading screen is not over, or by the clock on a visible
// page that draws none (D347).
import { describe, expect, it } from 'vitest';
import { READY_WAIT_MS, ReadySignal } from './readySignal';

function page() {
  const log: string[] = [];
  const s = { cover: true, hidden: false, now: 0, tick: () => {}, cleared: false };
  const r = new ReadySignal(
    { loaded: () => void log.push('ready'), track: (name, data) => void log.push(`${name} ${String(data?.['by'])} cover=${String(data?.['cover'])}`) },
    () => s.cover,
    () => ({}),
    { get hidden() { return s.hidden; } },
    { every: (fn) => ((s.tick = fn), 1), clear: () => void (s.cleared = true), now: () => s.now },
  );
  return { r, log, s };
}

describe('game_ready', () => {
  it('waits for the start to be over and the loading screen to go, then goes out once with a frame', () => {
    const { r, log, s } = page();
    r.frame();
    expect(log).toEqual([]);
    r.arm();
    r.frame(); // a wait for art still covers the game
    expect(log).toEqual([]);
    s.cover = false;
    r.frame();
    r.frame();
    expect(log).toEqual(['ready', 'ready_sent frame cover=false']);
    expect(r.done).toBe(true);
    expect(s.cleared).toBe(true);
  });

  it('goes out by the clock on a visible page that draws no frame, covered or not', () => {
    const { r, log, s } = page();
    r.arm();
    s.now = READY_WAIT_MS - 1;
    s.tick();
    expect(log).toEqual([]);
    s.now = READY_WAIT_MS;
    s.tick();
    s.tick();
    expect(log).toEqual(['ready', 'ready_sent timer cover=true']);
  });

  it('does not count the time a page is hidden, nor a covered page whose frames keep coming', () => {
    const { r, log, s } = page();
    r.arm();
    s.hidden = true;
    s.now = 10_000;
    s.tick();
    s.hidden = false;
    s.now = 10_000 + READY_WAIT_MS - 1;
    s.tick();
    expect(log).toEqual([]);
    r.frame(); // under the loading screen: the wait starts over
    s.now += READY_WAIT_MS - 1;
    s.tick();
    expect(log).toEqual([]);
    s.now += 1;
    s.tick();
    expect(log).toEqual(['ready', 'ready_sent timer cover=true']);
  });
});
