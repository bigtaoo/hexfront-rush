import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NetClient, NetMsg } from '../net/netClient';
import { Engine } from '../sim/engine';
import { InputCollector } from '../sim/input';
import { ENGINE_VERSION } from '../sim/rules';
import { makeConfig } from '../sim/setup';
import type { Game } from './game';
import { HELD_MS, loadRoom, Online, resumeHere, ROOM_KEY } from './online';

describe('loadRoom', () => {
  it('reads a saved room', () => {
    expect(loadRoom(JSON.stringify({ code: 'AB12', seat: 2, token: 't' }))).toEqual({ code: 'AB12', seat: 2, token: 't' });
  });

  it('rejects missing, corrupt and incomplete rooms', () => {
    expect(loadRoom(null)).toBeNull();
    expect(loadRoom('{')).toBeNull();
    expect(loadRoom(JSON.stringify({ code: 'AB12', seat: 1 }))).toBeNull();
    expect(loadRoom(JSON.stringify({ code: '', seat: 1, token: 't' }))).toBeNull();
  });
});

/** A link that keeps what it sent, and can be cut. */
function fakeLink() {
  const sent: NetMsg[] = [];
  const link = {
    up: true,
    closed: false,
    state: 'open',
    send: (m: NetMsg) => (link.up ? (sent.push(m), true) : false),
    close: () => void (link.closed = true),
    connect: () => {},
  };
  return { link, sent, client: link as unknown as NetClient };
}

/** The little of a Game these tests reach: what Online reads before it would start a match. */
function fakeGame(o: { platform?: string; mode?: string; state?: string } = {}) {
  return {
    platform: { name: o.platform ?? 'web' },
    mode: o.mode ?? 'demo',
    state: o.state ?? 'menu',
    collector: new InputCollector(1),
    setupEngine: vi.fn(),
    toMenu: vi.fn(),
    tele: { quit: vi.fn() },
  };
}

/** A sessionStorage that is just a map. */
function fakeStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  const touched: string[] = [];
  const store = {
    getItem: (k: string) => (touched.push('get'), m.get(k) ?? null),
    setItem: (k: string, v: string) => (touched.push('set'), void m.set(k, v)),
    removeItem: (k: string) => (touched.push('remove'), void m.delete(k)),
  };
  return { store, m, touched };
}

afterEach(() => vi.unstubAllGlobals());

describe('sending taps', () => {
  it('holds a tap the link was down for, and sends it first once it is back', () => {
    // before, the tap was drained and then the send failed: the build was lost without a word
    const g = fakeGame();
    const on = new Online(g as unknown as Game, 'ws://relay');
    const { link, sent, client } = fakeLink();
    on.client = client;
    link.up = false;
    g.collector.flipTile(5);
    on.sendInput();
    g.collector.flipTile(9);
    on.sendInput();
    expect(sent).toEqual([]);
    link.up = true;
    on.sendInput();
    on.sendInput();
    on.sendInput();
    expect(sent).toEqual([
      { t: 'cmd', c: [5, 0, 0, 0] },
      { t: 'cmd', c: [9, 0, 0, 0] },
    ]);
  });

  it('lets a forfeit go ahead of a held tap', () => {
    const g = fakeGame();
    const on = new Online(g as unknown as Game, 'ws://relay');
    const { link, sent, client } = fakeLink();
    on.client = client;
    link.up = false;
    g.collector.flipTile(5);
    on.sendInput();
    g.collector.forfeit();
    link.up = true;
    on.sendInput();
    expect(sent).toEqual([{ t: 'cmd', c: [-1, 0, 0, 1] }]);
  });

  it('lets taps from a long outage go, so old moves are not played on a board that moved on', () => {
    vi.useFakeTimers();
    try {
      const g = fakeGame();
      const on = new Online(g as unknown as Game, 'ws://relay');
      const { link, sent, client } = fakeLink();
      on.client = client;
      link.up = false;
      g.collector.flipTile(5);
      on.sendInput();
      g.collector.flipTile(9);
      vi.advanceTimersByTime(HELD_MS - 100);
      on.sendInput(); // still down: the age counts from the first try, not each retry
      vi.advanceTimersByTime(200);
      link.up = true;
      on.sendInput();
      expect(sent).toEqual([]);
      g.collector.flipTile(7); // a tap after the link came back goes as usual
      on.sendInput();
      expect(sent).toEqual([{ t: 'cmd', c: [7, 0, 0, 0] }]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('sending hashes', () => {
  it('sends only the newest checkpoint of a frame, so a catch-up is one message, not hundreds', () => {
    // before, a reload five minutes in replayed 300 checkpoints in one frame and sent a hash for
    // each: past what the relay takes from one socket in a second
    const g = fakeGame();
    const on = new Online(g as unknown as Game, 'ws://relay');
    const { sent, client } = fakeLink();
    on.client = client;
    for (let k = 1; k <= 300; k++) on.sendHash({ tick: k * 30, hash: () => k } as unknown as Engine);
    expect(sent).toEqual([]);
    on.sendInput(); // the next frame
    on.sendInput();
    expect(sent).toEqual([{ t: 'hash', tick: 9000, h: 300 }]);
  });

  it('does not even hash a checkpoint that a later one of the same catch-up will replace', () => {
    const on = new Online(fakeGame() as unknown as Game, 'ws://relay');
    const { sent, client } = fakeLink();
    on.client = client;
    const clock = 9000; // where the relay's frames have got to
    (on as unknown as { net: { backlog: (t: number) => number } }).net = { backlog: (t) => clock - t };
    let hashed = 0;
    for (let k = 1; k < 300; k++) on.sendHash({ tick: k * 30, hash: () => (hashed++, k) } as unknown as Engine);
    expect(hashed).toBe(5); // the last 150 ticks before the clock: 8850 .. 8970
    on.sendInput();
    expect(sent).toEqual([{ t: 'hash', tick: 8970, h: 299 }]);
  });

  it('forgets a held hash when the link is dropped', () => {
    const on = new Online(fakeGame() as unknown as Game, 'ws://relay');
    on.client = fakeLink().client;
    on.sendHash({ tick: 30, hash: () => 1 } as unknown as Engine);
    on.stop();
    const { sent, client } = fakeLink();
    on.client = client;
    on.sendInput();
    expect(sent).toEqual([]);
  });
});

describe('the config of an online match', () => {
  it('is the seed and nothing else, whatever the message says', () => {
    const g = { ...fakeGame(), recorder: { start: vi.fn() }, show: vi.fn(), renderer: { banner: vi.fn() }, sound: { music: vi.fn() },
      eng: new Engine({ seed: 77 }), tele: { quit: vi.fn(), start: vi.fn() }, platform: { name: 'web', level: vi.fn(), gameplayStart: vi.fn() } };
    vi.stubGlobal('sessionStorage', fakeStorage().store);
    const on = new Online(g as unknown as Game, 'ws://relay');
    on.client = fakeLink().client;
    const grown = { unitAtk: new Array<number>(10).fill(400), raze: 200 };
    const m = { t: 'match_start', code: 'AB12', seat: 1, seed: 77, startFrame: 0, token: 't', blue: grown, config: { seed: 1, blue: grown } };
    (on as unknown as { onMessage: (m: NetMsg) => void }).onMessage(m as unknown as NetMsg);
    expect(g.setupEngine).toHaveBeenCalledTimes(1);
    expect(g.setupEngine.mock.calls[0]!.slice(0, 2)).toEqual([makeConfig({ seed: 77 }), 1]);
  });
});

describe('resuming at boot', () => {
  const room = JSON.stringify({ code: 'AB12', seat: 2, token: 't' });
  const resync: NetMsg = { t: 'conn_resync', code: 'AB12', seat: 2, seed: 7, startFrame: 0, curFrame: 40, log: [] };

  it('gives the seat up when the player has started something else by the time it answers', () => {
    // before, the answer took over the solo match: its recording, upload and telemetry never ended
    const { store, m } = fakeStorage({ [ROOM_KEY]: room });
    vi.stubGlobal('sessionStorage', store);
    const g = fakeGame();
    const on = new Online(g as unknown as Game, 'ws://relay');
    const { link, sent, client } = fakeLink();
    on.client = client;
    on.resume();
    expect(on.phase).toBe('match');
    Object.assign(g, { mode: 'solo', state: 'match' }); // the player went on to a solo match
    (on as unknown as { onMessage: (m: NetMsg) => void }).onMessage(resync);
    expect(g.setupEngine).not.toHaveBeenCalled();
    expect(sent).toEqual([{ t: 'leave' }]);
    expect(link.closed).toBe(true);
    expect(on.phase).toBe('off');
    expect(m.has(ROOM_KEY)).toBe(false);
    // and a room_closed still on its way does not send the solo match to the menu
    (on as unknown as { onMessage: (m: NetMsg) => void }).onMessage({ t: 'room_closed', why: 'left' });
    expect(g.toMenu).not.toHaveBeenCalled();
  });

  it('gives the seat up on the campaign map, a brief or the board too, which run the menu demo', () => {
    // before, it went by the mode, and those screens keep the menu's 'demo': the answer pulled the
    // player out of a brief into the old match
    for (const state of ['campaign', 'brief'] as const) {
      const { store } = fakeStorage({ [ROOM_KEY]: room });
      vi.stubGlobal('sessionStorage', store);
      const g = fakeGame();
      const on = new Online(g as unknown as Game, 'ws://relay');
      const { sent, client } = fakeLink();
      on.client = client;
      on.resume();
      g.state = state; // mode stays 'demo'
      (on as unknown as { onMessage: (m: NetMsg) => void }).onMessage(resync);
      expect(g.setupEngine).not.toHaveBeenCalled();
      expect(sent).toEqual([{ t: 'leave' }]);
      expect(on.phase).toBe('off');
    }
    expect((['boot', 'menu', 'howto'] as const).every((st) => resumeHere(st))).toBe(true);
    expect(['campaign', 'brief', 'match', 'result', 'online'].some((st) => resumeHere(st as never))).toBe(false);
  });

  it('gives the seat up when the player opens the lobby before it answers', () => {
    // before, the answer came on the lobby's own link and took the player back into the old match
    const { store, m } = fakeStorage({ [ROOM_KEY]: room });
    vi.stubGlobal('sessionStorage', store);
    const g = Object.assign(fakeGame(), { sound: { unlock: () => {}, play: () => {} }, show: vi.fn() });
    const on = new Online(g as unknown as Game, 'ws://relay');
    const { link, sent, client } = fakeLink();
    on.client = client;
    on.resume();
    expect(on.phase).toBe('match');
    // the lobby panel
    vi.stubGlobal('document', { querySelector: () => null, getElementById: () => ({ classList: { toggle: () => {}, add: () => {} }, textContent: '' }) });
    on.open();
    expect(sent).toEqual([{ t: 'leave' }]);
    expect(link.closed).toBe(true);
    expect(on.client).toBeNull();
    expect(on.phase).toBe('lobby');
    expect(m.has(ROOM_KEY)).toBe(false);
  });

  it('keeps no room on Playgama, whose rules allow the Bridge storage only', () => {
    const { store, touched } = fakeStorage({ [ROOM_KEY]: room });
    vi.stubGlobal('sessionStorage', store);
    const g = fakeGame({ platform: 'playgama' });
    const on = new Online(g as unknown as Game, 'ws://relay');
    on.client = fakeLink().client;
    on.resume();
    expect(on.phase).toBe('off'); // nothing read, so nothing to resume
    (on as unknown as { remember: () => void }).remember();
    on.stop();
    expect(touched).toEqual([]);
  });

  it("keeps none either on the Bridge's mock or in the QA tool, where the platform says web", () => {
    const { store, touched } = fakeStorage({ [ROOM_KEY]: room });
    vi.stubGlobal('sessionStorage', store);
    vi.stubGlobal('bridge', {});
    const on = new Online(fakeGame() as unknown as Game, 'ws://relay');
    on.client = fakeLink().client;
    on.resume();
    expect(on.phase).toBe('off');
    (on as unknown as { remember: () => void }).remember();
    expect(touched).toEqual([]);
  });
});

describe('the end of a room', () => {
  const el = () => ({ classList: { add: () => {}, remove: () => {}, toggle: () => {} }, textContent: '' });
  const msg = (on: Online, m: NetMsg) => (on as unknown as { onMessage: (m: NetMsg) => void }).onMessage(m);

  it('sends the last checkpoint before the result, so the relay hears it while the room is open', () => {
    vi.stubGlobal('document', { getElementById: el });
    const on = new Online(fakeGame() as unknown as Game, 'ws://relay');
    const { sent, client } = fakeLink();
    on.client = client;
    on.sendHash({ tick: 900, hash: () => 7 } as unknown as Engine);
    on.matchOver({ tick: 910, hash: () => 8 } as unknown as Engine, { winner: 1 } as never);
    expect(sent).toEqual([
      { t: 'hash', tick: 900, h: 7 },
      { t: 'over', tick: 910, winner: 1, h: 8 },
    ]);
    expect(on.phase).toBe('over');
  });

  it('takes the player back to the menu when the room closes mid-match, and leaves the results alone after the end', () => {
    for (const [ended, toMenu] of [[false, 1], [true, 0]] as const) {
      const g = { ...fakeGame({ mode: 'online', state: 'match' }), eng: { phase: ended ? 2 : 1 } };
      const on = new Online(g as unknown as Game, 'ws://relay');
      const { link, client } = fakeLink();
      on.client = client;
      on.phase = 'match';
      msg(on, { t: 'room_closed' });
      expect(on.phase).toBe('off');
      expect(link.closed).toBe(true);
      expect(on.client).toBe(null);
      expect(g.toMenu).toHaveBeenCalledTimes(toMenu);
      // a match the relay cut short is a quit of its own kind (D203)
      expect(g.tele.quit.mock.calls).toEqual(toMenu ? [['dropped']] : []);
    }
  });
});

describe('the engine version of an online match', () => {
  // the relay seats two players together only when both send the same `ev` (server/relay.ts): this
  // engine playing older recordings (rules.ts playable) must never loosen that
  it('goes out with a new room and with a join, exactly this one', () => {
    vi.stubGlobal('document', { getElementById: () => ({ value: 'ab12', textContent: '', style: {}, classList: { toggle: vi.fn(), add: vi.fn(), remove: vi.fn() } }) });
    for (const ask of ['create', 'join'] as const) {
      const on = new Online({ ...fakeGame(), sound: { play: vi.fn() } } as unknown as Game, 'ws://relay');
      const { sent, client } = fakeLink();
      on.client = client;
      on.lobbyText = () => {};
      on[ask]();
      expect(sent).toEqual([{ t: ask, ev: ENGINE_VERSION, ...(ask === 'join' ? { code: 'AB12' } : {}) }]);
    }
  });
});
