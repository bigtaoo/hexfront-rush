// A room's whole life, run on a clock we move by hand: two seats arriving, the commands they send,
// the hashes they agree (or do not) on, a seat that drops out and comes back, one that never does,
// and the four ways a room ends. None of it needed a socket or a second of real time, and none of
// it had a test before: the online path is the one part of the game that cannot be stepped through
// in a browser on its own.

import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '../src/sim/rules.ts';
import type { ShelfDoc } from './replayShelf.ts';
import { CHECK_EVERY, CMD_AHEAD, FORFEIT_MS, IDLE_ROOM_MS, OVER_MS, PROTOCOL, Room, SEAT_CMDS, WAIT_ROOM_MS, type Client, type Msg, type RoomHost } from './room.ts';

/** A socket that keeps what was sent to it, and remembers being closed. */
function fakeWs() {
  const got: Msg[] = [];
  const closes: number[] = [];
  const ws = {
    readyState: 1,
    send: (s: string) => got.push(JSON.parse(s) as Msg),
    close: (code: number) => closes.push(code),
  } as unknown as Client;
  return { ws, got, closes, last: (t: string) => [...got].reverse().find((m) => m.t === t) };
}

function table() {
  let now = 100000;
  const kept: ShelfDoc[] = [];
  const gone: string[] = [];
  const host: RoomHost = {
    now: () => now,
    log: () => {},
    closed: (code) => gone.push(code),
    keep: (doc) => kept.push(doc),
    armed: () => {},
  };
  const room = new Room('ABCD', host);
  room.ev = ENGINE_VERSION;
  return { room, kept, gone, pass: (ms: number) => (now += ms), at: () => now };
}

/** Both seats in, the match started, their sockets handed back. */
function started() {
  const t = table();
  const a = fakeWs(), b = fakeWs();
  t.room.join(a.ws);
  t.room.join(b.ws);
  return { ...t, a, b };
}

/** Beats the room until its clock has closed frame `to`. */
function runTo(room: Room, to: number) {
  while (room.fb!.curFrame < to) room.pulse();
}

describe('taking seats', () => {
  it('seats two and starts, and has nothing left for a third', () => {
    const t = table();
    const a = fakeWs(), b = fakeWs(), c = fakeWs();
    expect(t.room.join(a.ws)).toBe(1);
    expect(t.room.started()).toBe(false);
    expect(a.got[0]).toMatchObject({ t: 'room', code: 'ABCD', seat: 1, v: PROTOCOL });
    expect(String(a.got[0]!.token)).toHaveLength(24); // a token nobody can guess their way into

    expect(t.room.join(b.ws)).toBe(2);
    expect(t.room.started()).toBe(true);
    expect(a.last('match_start')).toMatchObject({ seed: t.room.seed, seat: 1, startFrame: 0 });
    expect(b.last('match_start')).toMatchObject({ seed: t.room.seed, seat: 2, startFrame: 0 });
    expect(a.got[0]!.token).not.toBe(b.got[0]!.token);

    expect(t.room.join(c.ws)).toBe(0);
    expect(c.got).toEqual([]);
  });

  it('gives a seat back when it leaves before the match, and closes with the last one', () => {
    const t = table();
    const a = fakeWs(), b = fakeWs();
    t.room.join(a.ws);
    t.room.onClose(1);
    expect(t.room.seats[1]).toBe(null);
    expect(t.gone).toEqual(['ABCD']); // nobody in it and nothing started: gone at once
    // the seat it gave back is the one the next player takes
    const t2 = table();
    t2.room.join(a.ws);
    t2.room.join(b.ws);
    expect(t2.room.started()).toBe(true);
  });
});

describe('the commands it stamps', () => {
  it('puts each on the next open frame, under the seat that sent it', () => {
    const t = started();
    t.room.onCmd(1, { t: 'cmd', c: [7, 0, 0, 0] });
    t.room.onCmd(2, { t: 'cmd', c: [9, 0, 0, 0] });
    t.room.pulse();
    // [frame, owner, flip, r1, r2, ff], ordered by owner within the frame
    expect(t.room.fb!.log).toEqual([
      [0, 1, 7, 0, 0, 0],
      [0, 2, 9, 0, 0, 0],
    ]);
    expect(t.a.last('frame_batch')).toMatchObject({ to: 2, frames: [[0, [[0, 1, 7, 0, 0, 0], [0, 2, 9, 0, 0, 0]]]] });
    expect(t.b.last('frame_batch')).toBeTruthy(); // both seats get the same batch
  });

  it('drops anything that is not four whole numbers, rather than stamping it', () => {
    // the sim unpacks these without looking: a string or a float here is a desync at best
    const t = started();
    for (const c of [undefined, 'flip', [1, 2, 3], [1, 2, 3, 4, 5], [1, 2, 3, 1.5], [1, 2, 3, '4'], [1, 2, 3, NaN]]) {
      t.room.onCmd(1, { t: 'cmd', c });
    }
    t.room.pulse();
    expect(t.room.fb!.log).toEqual([]);
  });

  it('spreads a burst over one frame each, and drops what would queue too far ahead', () => {
    // a script cannot put a hundred builds on one tick, nor book the next minute of frames
    const t = started();
    for (let i = 0; i < CMD_AHEAD + 5; i++) t.room.onCmd(1, { t: 'cmd', c: [i, 0, 0, 0] });
    t.room.onCmd(2, { t: 'cmd', c: [99, 0, 0, 0] });
    runTo(t.room, CMD_AHEAD + 3);
    const mine = t.room.fb!.log.filter((c) => c[1] === 1);
    expect(mine.map((c) => c[0])).toEqual([...Array(CMD_AHEAD).keys()]); // frames 0, 1, 2, ...
    expect(mine.map((c) => c[2])).toEqual([...Array(CMD_AHEAD).keys()]); // the first ones, in order
    expect(t.room.fb!.log.filter((c) => c[1] === 2)).toEqual([[0, 2, 99, 0, 0, 0]]); // the other seat is not held up
    // and each one thrown away is said so to its sender, and to nobody else
    expect(t.a.got.filter((m) => m.t === 'cmd_drop')).toHaveLength(5);
    expect(t.b.got.some((m) => m.t === 'cmd_drop')).toBe(false);
    // once the clock has caught up, the seat sends again
    const next = t.room.fb!.curFrame + 1;
    t.room.onCmd(1, { t: 'cmd', c: [50, 0, 0, 0] });
    t.room.pulse();
    expect(t.room.fb!.log.at(-1)).toEqual([next, 1, 50, 0, 0, 0]);
  });

  it('holds each seat to half of what a replay keeps, and still takes its forfeit', () => {
    const t = started();
    t.room.seats[1]!.cmds = SEAT_CMDS - 1; // as if it had sent all but one already
    t.room.onCmd(1, { t: 'cmd', c: [1, 0, 0, 0] });
    t.room.onCmd(1, { t: 'cmd', c: [2, 0, 0, 0] });
    t.room.onCmd(1, { t: 'cmd', c: [-1, 0, 0, 1] });
    t.room.onCmd(1, { t: 'cmd', c: [-1, 0, 0, 1] });
    runTo(t.room, 5);
    expect(t.room.fb!.log).toEqual([
      [0, 1, 1, 0, 0, 0],
      [1, 1, -1, 0, 0, 1], // the forfeit goes, once
    ]);
    expect(t.a.got.filter((m) => m.t === 'cmd_drop')).toHaveLength(1); // the one past the share
  });

  it('takes nothing more once the match is over', () => {
    const t = started();
    t.room.onOver(1, { t: 'over', winner: 1, h: 5, tick: 90 });
    t.room.onCmd(2, { t: 'cmd', c: [7, 0, 0, 0] });
    t.room.pulse();
    expect(t.room.fb!.log).toEqual([]);
  });
});

describe('the hashes the seats report', () => {
  const hash = (r: Room, seat: number, tick: number, h: number) => r.onHash(seat, { t: 'hash', tick, h });

  it('keeps a checkpoint the two of them agree on', () => {
    const t = started();
    runTo(t.room, 60);
    hash(t.room, 1, 30, 0xabc);
    expect(t.room.checks).toEqual([]); // one seat alone says nothing
    hash(t.room, 2, 30, 0xabc);
    hash(t.room, 1, 60, 0xdef);
    hash(t.room, 2, 60, 0xdef);
    expect(t.room.checks).toEqual([[30, 0xabc], [60, 0xdef]]);
    expect(t.room.hashes.size).toBe(0); // and the answered ticks are let go
    expect(t.a.got.some((m) => m.t === 'desync')).toBe(false);
  });

  it('tells both seats the moment they differ, and remembers the first time', () => {
    const t = started();
    runTo(t.room, 120);
    hash(t.room, 1, 30, 0xabc);
    hash(t.room, 2, 30, 0xabc);
    hash(t.room, 1, 60, 1);
    hash(t.room, 2, 60, 2);
    expect(t.room.desync).toEqual({ tick: 60, h: [1, 2] });
    expect(t.a.last('desync')).toMatchObject({ tick: 60 });
    expect(t.b.last('desync')).toMatchObject({ tick: 60 });
    // from here the two of them are playing different matches: no later tick is a checkpoint,
    // and the first parting of the ways is the one worth keeping
    hash(t.room, 1, 90, 7);
    hash(t.room, 2, 90, 7);
    hash(t.room, 1, 120, 3);
    hash(t.room, 2, 120, 4);
    expect(t.room.checks).toEqual([[30, 0xabc]]);
    expect(t.room.desync).toEqual({ tick: 60, h: [1, 2] });
  });

  it('ignores a hash sent before the match has started', () => {
    const t = table();
    t.room.join(fakeWs().ws);
    expect(() => t.room.onHash(1, { t: 'hash', tick: CHECK_EVERY, h: 5 })).not.toThrow();
    expect(t.room.seats[1]!.lastCheck).toBe(0);
  });

  it('never takes tick 0 as a checkpoint (no seat has stepped it), and still takes the first real one', () => {
    const t = started();
    runTo(t.room, CHECK_EVERY);
    hash(t.room, 1, 0, 0x11);
    hash(t.room, 2, 0, 0x11);
    expect(t.room.checks).toEqual([]);
    expect(t.room.hashes.size).toBe(0);
    hash(t.room, 1, CHECK_EVERY, 0x22);
    hash(t.room, 2, CHECK_EVERY, 0x22);
    expect(t.room.checks).toEqual([[CHECK_EVERY, 0x22]]);
  });

  it('ignores a tick or a hash that is not a whole number', () => {
    const t = started();
    runTo(t.room, 60);
    t.room.onHash(1, { t: 'hash', tick: 1.5, h: 1 });
    t.room.onHash(1, { t: 'hash', tick: 30, h: 'x' });
    expect(t.room.hashes.size).toBe(0);
  });

  it('takes only checkpoint ticks the clock has reached, each once and in order', () => {
    const t = started();
    runTo(t.room, 59); // frames 0..59 closed: a seat may have stepped to tick 60
    hash(t.room, 1, 31, 5); // not a checkpoint
    hash(t.room, 1, 90, 5); // a tick no seat can have reached yet
    expect(t.room.hashes.size).toBe(0);
    hash(t.room, 1, 60, 6);
    hash(t.room, 1, 30, 7); // behind its own last one (a reload hashing the match over again)
    hash(t.room, 1, 60, 8); // the same tick twice
    expect([...t.room.hashes]).toEqual([[60, [null, 6, null]]]);
  });

  it('cannot crowd out the other seat\'s hashes with made-up ticks', () => {
    // before, a seat could send 64 future ticks and push out the one its opponent was about to
    // answer, so a real desync was never seen; now its made-up ticks are never taken
    const t = started();
    runTo(t.room, 30);
    hash(t.room, 2, 30, 0xbad);
    for (let k = 2; k <= 500; k++) hash(t.room, 1, k * 30, k);
    expect([...t.room.hashes.keys()]).toEqual([30]); // none of them counted
    hash(t.room, 1, 30, 0xabc);
    expect(t.room.desync).toEqual({ tick: 30, h: [0xabc, 0xbad] });
    expect(t.b.last('desync')).toMatchObject({ tick: 30 });
  });

  it('lets go of what one seat said once the other has gone past it without saying', () => {
    // a seat that never answers must not grow the room without end
    const t = started();
    runTo(t.room, 3000);
    for (let k = 1; k <= 100; k++) hash(t.room, 1, k * 30, k);
    expect(t.room.hashes.size).toBe(100);
    hash(t.room, 2, 3000, 100);
    expect(t.room.hashes.size).toBe(0);
    expect(t.room.checks).toEqual([[3000, 100]]);
  });
});

describe('a seat that goes away', () => {
  it('tells the other seat, and forfeits for it after half a minute', () => {
    const t = started();
    t.room.onClose(2);
    expect(t.a.last('peer_status')).toMatchObject({ seat: 2, online: false });
    t.pass(FORFEIT_MS);
    t.room.pulse();
    expect(t.room.fb!.log).toEqual([]); // not yet: a train tunnel is not a forfeit
    t.pass(1);
    t.room.pulse();
    expect(t.room.fb!.log).toEqual([[3, 2, -1, 0, 0, 1]]); // flip -1, ff 1: seat 2 gives up
    t.pass(FORFEIT_MS * 2);
    t.room.pulse();
    t.room.pulse();
    expect(t.room.fb!.log).toHaveLength(1); // and only ever once
  });

  it('picks the match up again where it left off', () => {
    const t = started();
    t.room.onCmd(1, { t: 'cmd', c: [7, 0, 0, 0] });
    t.room.pulse();
    t.room.onCmd(1, { t: 'cmd', c: [8, 0, 0, 0] });
    t.room.pulse();
    t.room.onClose(2);
    const again = fakeWs();
    t.room.resume(again.ws, 2, 1); // it has everything up to frame 1
    expect(t.room.seats[2]!.online).toBe(true);
    expect(again.last('conn_resync')).toMatchObject({ seed: t.room.seed, seat: 2, curFrame: t.room.fb!.curFrame, log: [[3, 1, 8, 0, 0, 0]] });
    expect(t.a.last('peer_status')).toMatchObject({ seat: 2, online: true });
    // and it no longer forfeits for a seat that is back
    t.pass(FORFEIT_MS + 1);
    t.room.pulse();
    expect(t.room.fb!.log.every((c) => c[2] !== -1)).toBe(true);
  });

  it("keeps a seat's booked frames across a resume, so nothing it sends lands twice on one frame", () => {
    const t = started();
    for (const f of [1, 2, 3]) t.room.onCmd(2, { t: 'cmd', c: [f, 0, 0, 0] }); // frames 0, 1, 2
    t.room.onClose(2);
    t.room.resume(fakeWs().ws, 2, -1);
    t.room.onCmd(2, { t: 'cmd', c: [4, 0, 0, 0] });
    runTo(t.room, 4);
    expect(t.room.fb!.log.map((c) => [c[0], c[2]])).toEqual([[0, 1], [1, 2], [2, 3], [3, 4]]);
  });

  it('hangs up on the socket a seat is resuming away from', () => {
    // the same player on a second tab, or a connection the server has not noticed is dead
    const t = started();
    const again = fakeWs();
    t.room.resume(again.ws, 2, -1);
    expect(t.b.closes).toEqual([4000]);
    expect(again.last('conn_resync')).toBeTruthy();
    expect(t.room.seats[2]!.ws).toBe(again.ws);
  });
});

describe('the ways it ends', () => {
  it('tells both seats the result when both have reported it, and says whether they agree', () => {
    const t = started();
    t.room.onOver(1, { t: 'over', winner: 1, h: 42, tick: 900 });
    expect(t.a.got.some((m) => m.t === 'match_over')).toBe(false);
    t.room.onOver(2, { t: 'over', winner: 1, h: 42, tick: 900 });
    expect(t.a.last('match_over')).toEqual({ t: 'match_over', winner: 1, agree: true });
    expect(t.b.last('match_over')).toEqual({ t: 'match_over', winner: 1, agree: true });
  });

  it('says so when the two of them disagree about what happened', () => {
    const t = started();
    t.room.onOver(1, { t: 'over', winner: 1, h: 42, tick: 900 });
    t.room.onOver(2, { t: 'over', winner: 2, h: 43, tick: 900 });
    expect(t.a.last('match_over')).toEqual({ t: 'match_over', winner: 1, agree: false });
  });

  it('closes a few seconds after the result, keeps the replay, and beats no more', () => {
    const t = started();
    t.room.onCmd(1, { t: 'cmd', c: [7, 0, 0, 0] });
    t.room.pulse();
    t.room.onHash(1, { t: 'hash', tick: 1, h: 99 });
    t.room.onHash(2, { t: 'hash', tick: 1, h: 99 });
    t.room.onOver(1, { t: 'over', winner: 1, h: 99, tick: 1 });
    t.room.onOver(2, { t: 'over', winner: 1, h: 99, tick: 1 });
    t.pass(OVER_MS);
    expect(t.room.pulse()).toBe(true);
    expect(t.gone).toEqual([]);
    t.pass(1);
    expect(t.room.pulse()).toBe(false);
    expect(t.gone).toEqual(['ABCD']);
    expect(t.a.last('room_closed')).toMatchObject({ why: 'over' });
    expect(t.kept).toHaveLength(1);
    expect(t.kept[0]).toMatchObject({ kind: 'online', end: 'over' });
    // whatever happens next, the room is gone and its replay is kept once
    t.room.close('again');
    expect(t.room.pulse()).toBe(false);
    expect(t.gone).toEqual(['ABCD']);
    expect(t.kept).toHaveLength(1);
  });

  it('waits two minutes for a pair that both dropped out, then gives up on them', () => {
    const t = started();
    t.room.onCmd(1, { t: 'cmd', c: [7, 0, 0, 0] });
    t.room.pulse();
    t.room.onClose(1);
    t.pass(IDLE_ROOM_MS / 2);
    t.room.onClose(2);
    t.pass(IDLE_ROOM_MS);
    expect(t.room.pulse()).toBe(true); // the clock runs from the last one to leave
    t.pass(1);
    expect(t.room.pulse()).toBe(false);
    expect(t.gone).toEqual(['ABCD']);
  });

  it('closes a room nobody joins after a while, and keeps nothing', () => {
    const t = table();
    const a = fakeWs();
    t.room.join(a.ws);
    t.pass(WAIT_ROOM_MS);
    expect(t.room.sweep()).toBe(true);
    t.pass(1);
    expect(t.room.sweep()).toBe(false);
    expect(t.gone).toEqual(['ABCD']);
    expect(a.last('room_closed')).toMatchObject({ why: 'wait' });
    expect(t.kept).toEqual([]);
  });

  it('never sweeps a room whose match has started', () => {
    const t = started();
    t.pass(WAIT_ROOM_MS * 2);
    expect(t.room.sweep()).toBe(true);
    expect(t.gone).toEqual([]);
  });

  it('keeps nothing from a match that never started', () => {
    const t = table();
    const a = fakeWs();
    t.room.join(a.ws);
    t.room.onClose(1);
    expect(t.gone).toEqual(['ABCD']);
    expect(t.kept).toEqual([]);
  });
});
