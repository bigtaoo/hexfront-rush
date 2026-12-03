// One online room: two seats, the frame clock they share, and everything that can happen to them
// while a match runs. The relay (relay.ts) owns the sockets and the lobby of codes; this file owns
// what a room does, and it is told the time and where its replay goes, so a test can run a whole
// room's life in a few milliseconds without a socket or a clock.
//
// The room never runs the sim. It stamps each command with the sender's seat and hands out closed
// frames; the seats agree on state hashes at checkpoints, and with only two of them any mismatch
// is a desync for both. A seat that stays offline for FORFEIT_MS gives up on its own behalf.
//
// Nothing a seat sends is trusted to be fair. Its commands go out one per frame at most (a burst
// is spread over the next frames, CMD_AHEAD at most, the rest dropped), and each seat has half of
// what a replay may hold (SEAT_CMDS), so the log a room keeps always makes a replay. Its hashes
// count only on checkpoint ticks (every CHECK_EVERY), in order, and never past the frames the
// room has closed, so a seat cannot crowd out the other's hashes with made-up ticks. A room
// nobody joins closes after WAIT_ROOM_MS.
//
// Node runs the relay as is (built-in type stripping), so this file uses erasable TypeScript only.

import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { FrameBroadcast } from '../src/net/frameBroadcast.ts';
import { TICK_RATE } from '../src/sim/fixed.ts';
import { MAX_REPLAY_CHECKS, MAX_REPLAY_CMDS } from '../src/sim/replayShape.ts';
import { onlineDoc } from './collector.ts';
import type { ShelfDoc } from './replayShelf.ts';

/** The protocol version the client is told it is speaking. */
export const PROTOCOL = 1;
/** A seat offline this long, mid-match, forfeits on its own behalf. */
export const FORFEIT_MS = 30000;
/** A room nobody is connected to is kept this long, so a dropped pair can come back to it. */
export const IDLE_ROOM_MS = 120000;
/** The room closes this long after the first seat reported the result. */
export const OVER_MS = 5000;
/** A room made and never joined closes this long after it was made. */
export const WAIT_ROOM_MS = 10 * 60_000;
/** The seats hash their state on every tick that is a multiple of this (game.ts HASH_EVERY). */
export const CHECK_EVERY = TICK_RATE;
/** A seat's commands go one per frame; a burst may queue this many frames ahead, no further. */
export const CMD_AHEAD = 15;
/** Commands one seat may send in a match (its forfeit aside): half of what a replay holds, less
 *  one for each seat's forfeit, so the room's log always makes a replay. */
export const SEAT_CMDS = MAX_REPLAY_CMDS / 2 - 1;
/** Hashes still waiting for the other seat's answer, at most (a seat that never answers). */
const HASH_KEEP = 1024;

export interface Seat {
  token: string;
  ws: Client | null;
  online: boolean;
  offSince: number;
  forfeited?: boolean;
  /** The frame its last command was stamped on (-1: none yet). */
  lastFrame: number;
  /** Commands it has sent, its forfeit aside. */
  cmds: number;
  /** The last checkpoint tick it reported a hash for (0: none yet). Tick 0 is never one: a seat
   *  hashes a tick after stepping it (game.ts), so the first is CHECK_EVERY, as in the replay's checks. */
  lastCheck: number;
}
export interface Report {
  winner: number;
  h: number;
  tick: number;
}
export type Client = WebSocket & { room?: Room | null; seat?: number; isAlive?: boolean };
export type Msg = Record<string, unknown> & { t: string };

/** What a room needs from the world: the time, somewhere to log, the lobby to tell when it is
 *  gone, and the shelf its replay goes on (null keeps none; it may answer with a promise of
 *  whether it was kept, and `src` is whose share of the shelf it counts against). */
export interface RoomHost {
  now: () => number;
  log: (...a: unknown[]) => void;
  closed: (code: string) => void;
  keep: ((doc: ShelfDoc, src: string) => unknown) | null;
  /** The match has begun: beat the room (pulse) every FB_BATCH_MS until it says it is done. */
  armed: (room: Room) => void;
}

export const send = (ws: Client | null, msg: Msg): void => {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
};
const int = (v: unknown): number => (Number.isSafeInteger(v) ? (v as number) : 0);

export class Room {
  seats: (Seat | null)[] = [null, null, null];
  seed = crypto.randomInt(1, 0x7fffffff);
  /** The engine version the creator runs; a joiner must run the same (lockstep). */
  ev = 0;
  /** [tick, hash] both seats reported alike, and the first tick they did not. */
  checks: [number, number][] = [];
  desync: { tick: number; h: [number, number] } | null = null;
  fb: FrameBroadcast | null = null;
  /** tick -> [null, h1, h2] */
  hashes = new Map<number, (number | null)[]>();
  over: { at: number; reports: (Report | null)[] } | null = null;
  touched: number;
  /** When it was made. */
  readonly created: number;
  /** Whose share of the replay shelf its record counts against (the creator's address). */
  src = '';
  /** Set when the room closes, so it closes, and keeps its replay, exactly once. */
  gone = false;

  readonly code: string;
  private readonly host: RoomHost;

  constructor(code: string, host: RoomHost) {
    this.code = code;
    this.host = host;
    this.touched = host.now();
    this.created = this.touched;
  }
  started(): boolean {
    return !!this.fb;
  }
  broadcast(msg: Msg): void {
    for (let s = 1; s <= 2; s++) {
      const st = this.seats[s];
      if (st) send(st.ws, msg);
    }
  }
  join(ws: Client): number {
    const seat = !this.seats[1] ? 1 : !this.seats[2] ? 2 : 0;
    if (!seat) return 0;
    const st: Seat = { token: crypto.randomBytes(12).toString('hex'), ws, online: true, offSince: 0, lastFrame: -1, cmds: 0, lastCheck: 0 };
    this.seats[seat] = st;
    ws.room = this;
    ws.seat = seat;
    send(ws, { t: 'room', code: this.code, seat, token: st.token, v: PROTOCOL });
    if (this.seats[1] && this.seats[2]) this.start();
    return seat;
  }
  start(): void {
    this.fb = new FrameBroadcast({ startFrame: 0 });
    for (let s = 1; s <= 2; s++) send(this.seats[s]!.ws, { t: 'match_start', seed: this.seed, startFrame: 0, seat: s, code: this.code });
    this.host.log('room', this.code, 'start seed', this.seed);
    this.host.armed(this);
  }
  /** One beat of the frame clock (FB_BATCH_MS): the forfeits that are due, the frames that have
   *  closed, and the room's own end. False once it has closed and must not be beaten again. */
  pulse(): boolean {
    if (this.gone) return false;
    const fb = this.fb!;
    const now = this.host.now();
    for (let s = 1; s <= 2; s++) {
      const st = this.seats[s];
      if (st && !st.online && !this.over && now - st.offSince > FORFEIT_MS && !st.forfeited) {
        this.forfeit(s);
        this.host.log('room', this.code, 'seat', s, 'forfeits (offline)');
      }
    }
    const batch = fb.tick();
    this.broadcast({ t: 'frame_batch', to: batch.to, frames: batch.frames });
    if (this.over && now - this.over.at > OVER_MS) this.close('over');
    else if (!this.seats.some((s) => s && s.online) && now - this.touched > IDLE_ROOM_MS) this.close('idle');
    return !this.gone;
  }
  /** A room nobody joined closes WAIT_ROOM_MS after it was made (the lobby sweeps it, as it has
   *  no frame clock yet). False once it has closed. */
  sweep(): boolean {
    if (!this.gone && !this.started() && this.host.now() - this.created > WAIT_ROOM_MS) this.close('wait');
    return !this.gone;
  }
  /** Stamps one of `seat`'s commands on the frame after its last one (one per frame), at most
   *  CMD_AHEAD frames ahead of the clock; false when it is dropped. A forfeit always goes. */
  private stamp(seat: number, flip: number, r1: number, r2: number, ff: number): boolean {
    const fb = this.fb!;
    const st = this.seats[seat]!;
    const into = Math.max(0, st.lastFrame - fb.curFrame);
    if (!ff && into >= CMD_AHEAD) return false;
    st.lastFrame = fb.submit(seat, flip, r1, r2, ff, into);
    return true;
  }
  /** `seat` gives up, once (its forfeit command, its leave, or FORFEIT_MS offline). */
  forfeit(seat: number): void {
    const st = this.seats[seat];
    if (!st || st.forfeited || !this.fb || this.over) return;
    st.forfeited = true;
    this.stamp(seat, -1, 0, 0, 1);
  }
  onCmd(seat: number, m: Msg): void {
    if (this.over || !this.fb) return;
    const c = m.c;
    if (!Array.isArray(c) || c.length !== 4 || !c.every((v) => Number.isSafeInteger(v))) return;
    if (c[3]) return this.forfeit(seat);
    const st = this.seats[seat]!;
    // a command thrown away is said so to its seat (`cmd_drop`): the client has counted it as
    // sent, and would otherwise show a tap that did nothing and pair its send time with the next
    if (st.cmds < SEAT_CMDS && this.stamp(seat, c[0], c[1], c[2], 0)) st.cmds++;
    else send(st.ws, { t: 'cmd_drop' });
  }
  onHash(seat: number, m: Msg): void {
    if (!this.fb || !Number.isSafeInteger(m.tick) || !Number.isSafeInteger(m.h)) return;
    const tick = m.tick as number;
    const st = this.seats[seat]!;
    // a checkpoint tick, after this seat's last one (a reload plays the match again from the
    // start and hashes the old checkpoints twice), and one the clock has reached: a seat steps
    // a tick only once its frame has closed, so it hashes curFrame + 1 at the latest
    if (tick <= st.lastCheck || tick % CHECK_EVERY !== 0 || tick > this.fb.curFrame + 1) return;
    st.lastCheck = tick;
    // the other seat's hashes this one has gone past will never be answered
    for (const [t, h] of this.hashes) if (t < tick && h[seat] === null) this.hashes.delete(t);
    let e = this.hashes.get(tick);
    if (!e) {
      e = [null, null, null];
      this.hashes.set(tick, e);
      if (this.hashes.size > HASH_KEEP) this.hashes.delete(this.hashes.keys().next().value!);
    }
    e[seat] = m.h as number;
    if (e[1] !== null && e[2] !== null) {
      if (e[1] !== e[2]) {
        this.host.log('room', this.code, 'DESYNC at tick', tick, e[1].toString(16), e[2].toString(16));
        if (!this.desync) this.desync = { tick, h: [e[1], e[2]] };
        this.broadcast({ t: 'desync', tick });
      } else if (!this.desync && this.checks.length < MAX_REPLAY_CHECKS && tick > (this.checks[this.checks.length - 1]?.[0] ?? 0)) this.checks.push([tick, e[1]]);
      this.hashes.delete(tick);
    }
  }
  onOver(seat: number, m: Msg): void {
    // only a started match can be over: without this a seat that reports one before the room
    // starts leaves `over` behind, and the match closes on its first beat
    if (!this.fb) return;
    if (!this.over) this.over = { at: this.host.now(), reports: [null, null, null] };
    this.over.reports[seat] = { winner: int(m.winner), h: int(m.h), tick: int(m.tick) };
    const r = this.over.reports;
    if (r[1] && r[2]) {
      const agree = r[1].h === r[2].h;
      this.broadcast({ t: 'match_over', winner: r[1].winner, agree });
      this.host.log('room', this.code, 'over winner', r[1].winner, agree ? 'hashes agree' : 'RESULT HASH MISMATCH');
    }
  }
  onClose(seat: number): void {
    const st = this.seats[seat];
    if (!st) return;
    st.online = false;
    st.offSince = this.host.now();
    st.ws = null;
    this.touched = this.host.now();
    if (!this.started()) {
      this.seats[seat] = null;
      if (!this.seats[1] && !this.seats[2]) this.close('empty');
      return;
    }
    this.broadcast({ t: 'peer_status', seat, online: false });
  }
  resume(ws: Client, seat: number, have: unknown): void {
    const st = this.seats[seat]!;
    if (st.ws && st.ws !== ws) {
      st.ws.room = null;
      try {
        st.ws.close(4000, 'replaced');
      } catch {
        /* already gone */
      }
    }
    st.ws = ws;
    st.online = true;
    st.offSince = 0;
    ws.room = this;
    ws.seat = seat;
    const from = Number.isSafeInteger(have) ? (have as number) : -1;
    const fb = this.fb!;
    send(ws, { t: 'conn_resync', seed: this.seed, seat, code: this.code, startFrame: 0, curFrame: fb.curFrame, log: fb.logSince(from) });
    this.broadcast({ t: 'peer_status', seat, online: true });
  }
  close(why: string): void {
    if (this.gone) return;
    this.gone = true;
    if (this.fb && this.host.keep) this.record();
    for (let s = 1; s <= 2; s++) {
      const st = this.seats[s];
      if (st && st.ws) {
        send(st.ws, { t: 'room_closed', why });
        st.ws.room = null;
      }
    }
    this.host.closed(this.code);
    this.host.log('room', this.code, 'closed', why);
  }

  /** Keeps the match on the replay shelf (once, when the room closes). */
  record(): void {
    const reports = this.over ? this.over.reports : [null, null, null];
    const doc = onlineDoc({ code: this.code, seed: this.seed, ev: this.ev, log: this.fb!.log, checks: this.checks, reports, desync: this.desync }, this.host.now());
    if (!doc) return;
    const fail = (e: unknown) => this.host.log('room', this.code, 'replay not kept:', e instanceof Error ? e.message : e);
    try {
      void Promise.resolve(this.host.keep!(doc, this.src)).then((ok) => {
        if (ok === false) fail('too big');
        else this.host.log('room', this.code, 'replay kept', doc.end, 'to tick', doc.replay.endTick);
      }, fail);
    } catch (e) {
      fail(e);
    }
  }
}
