// A whole online match through the relay's Room, on a virtual clock and a jittery network: two
// clients step their engines off the room's frame batches the way game.ts does, play to the end,
// report it, and the room keeps the replay. One of them reloads 1:30 into the match and plays it all
// again from the seed in one frame, as a reload or a tab back from the background does. Every
// message a client sends goes through the relay's per-socket rate limit on its way in.
//
// room.test.ts takes the room apart message by message, and src/net/loopback.test.ts runs the
// frame clock alone for a minute; this is the one test that plays an online match to its end.

import { describe, expect, it } from 'vitest';
import { FB_BATCH_MS, type FrameBatch } from '../src/net/frameBroadcast.ts';
import { catchUpRate, NetInput } from '../src/net/netInput.ts';
import { Engine } from '../src/sim/engine.ts';
import { TICK_RATE } from '../src/sim/fixed.ts';
import type { Cmd } from '../src/sim/input.ts';
import { Prng } from '../src/sim/prng.ts';
import { ENGINE_VERSION } from '../src/sim/rules.ts';
import { scriptedPlayer } from '../src/test/scriptedPlayer.ts';
import { Rate } from './lobby.ts';
import type { ShelfDoc } from './replayShelf.ts';
import { Room, type Client, type Msg } from './room.ts';
import { ReplayRun } from '../src/sim/replayRun.ts';

/** game.ts: past this many ticks behind, a client plays up to the clock in one frame. */
const JUMP_BACKLOG = 150;
/** game.ts HASH_EVERY: a checkpoint hash every second of match. */
const HASH_EVERY = TICK_RATE;
/** How long a reloading page is away. */
const RELOAD_MS = 3000;

interface Flight {
  at: number;
  msg: Msg;
}

interface Side {
  seat: number;
  bot: (e: Engine) => Cmd | null;
  ws: Client;
  net: NetInput;
  eng: Engine;
  acc: number;
  lastSentTick: number;
  /** online.ts outHash: the newest checkpoint not sent yet, sent with the next frame's input. */
  outHash: { tick: number; h: number } | null;
  reported: boolean;
  down: Flight[];
  up: Flight[];
  /** The relay's rate limit for this socket, and what it would have turned away. */
  rate: Rate;
  refused: number;
  /** The most messages this side sent in one frame. */
  burst: number;
  agree: boolean | null;
}

function playOnline(o: { bots: 'scripted' | 'idle'; reloadAt?: number; jitter?: number; seed?: number }) {
  let now = 100000;
  const t0 = now;
  const rng = new Prng(91);
  const lat = () => 20 + rng.int(o.jitter ?? 150);
  const kept: ShelfDoc[] = [];
  const room = new Room('MTCH', { now: () => now, log: () => {}, closed: () => {}, keep: (doc) => kept.push(doc), armed: () => {} });
  room.ev = ENGINE_VERSION;
  // the room draws its seed at random; pinned, so the match is the same every run (some seeds
  // end before the reload)
  room.seed = o.seed ?? 7;

  const queue = (q: Flight[], msg: Msg) => q.push({ at: Math.max(q.length ? q[q.length - 1]!.at : 0, now + lat()), msg });
  const socket = (s: () => Side) => ({ readyState: 1, send: (j: string) => queue(s().down, JSON.parse(j) as Msg), close: () => {} }) as unknown as Client;
  const fresh = (side: Side) => {
    side.net = new NetInput({ seat: side.seat, startFrame: 0, now: () => now });
    side.eng = new Engine({ seed: room.seed, aiBlue: false, aiRed: false });
    side.acc = 0;
    side.lastSentTick = -1;
    side.outHash = null;
    side.reported = false;
  };
  const sides: Side[] = [];
  for (const seat of [1, 2]) {
    const side = {
      seat,
      bot: o.bots === 'idle' ? () => null : scriptedPlayer(seat, 500 + seat),
      down: [],
      up: [],
      rate: new Rate(),
      refused: 0,
      burst: 0,
      agree: null,
    } as unknown as Side;
    side.ws = socket(() => side);
    sides.push(side);
  }
  for (const s of sides) room.join(s.ws);
  for (const s of sides) fresh(s);

  const step = (s: Side, cmds: Cmd[]) => {
    s.eng.step(cmds);
    // online.sendHash: in a jump, a checkpoint a later one of the same frame replaces is skipped
    if (s.eng.tick % HASH_EVERY === 0 && s.net.backlog(s.eng.tick) <= JUMP_BACKLOG) s.outHash = { tick: s.eng.tick, h: s.eng.hash() };
    const r = s.eng.result;
    if (r && !s.reported) {
      s.reported = true; // events.ts -> online.matchOver: the held checkpoint, then the result
      if (s.outHash) queue(s.up, { t: 'hash', tick: s.outHash.tick, h: s.outHash.h });
      s.outHash = null;
      queue(s.up, { t: 'over', tick: s.eng.tick, winner: r.winner, h: s.eng.hash() });
    }
  };
  const reload = o.reloadAt === undefined ? null : sides[1]!;
  let away = false;
  let reloadCaughtUp = -1;

  for (; !room.gone && now - t0 < 15 * 60_000; now++) {
    const ms = now - t0;
    if ((ms + 1) % FB_BATCH_MS === 0) room.pulse();
    if (reload && ms === o.reloadAt) {
      // the page goes: what was on its way is lost, and the seat is offline
      away = true;
      reload.down.length = 0;
      reload.up.length = 0;
      room.onClose(reload.seat);
    }
    if (reload && away && ms === o.reloadAt! + RELOAD_MS) {
      // a new page, a new socket: it rebuilds from the seed and the whole log
      away = false;
      fresh(reload);
      reload.ws = socket(() => reload);
      reload.rate = new Rate();
      room.resume(reload.ws, reload.seat, -1);
    }
    for (const s of sides) {
      if (s === reload && away) continue;
      while (s.up.length && s.up[0]!.at <= now) {
        const m = s.up.shift()!.msg;
        if (s.rate.hit(now) !== 'ok') {
          s.refused++;
          continue;
        }
        if (m.t === 'cmd') room.onCmd(s.seat, m);
        else if (m.t === 'hash') room.onHash(s.seat, m);
        else if (m.t === 'over') room.onOver(s.seat, m);
      }
      while (s.down.length && s.down[0]!.at <= now) {
        const m = s.down.shift()!.msg;
        if (m.t === 'frame_batch') s.net.onBatch(m as unknown as FrameBatch);
        else if (m.t === 'conn_resync') s.net.onResync(m as unknown as { log: number[][]; curFrame: number });
        else if (m.t === 'match_over') s.agree = m.agree as boolean;
      }
      if (ms % 16 !== 0) continue;
      // one frame of game.ts advance(): online.sendInput (the held hash, then a tap) ...
      const sentBefore = s.up.length;
      if (s.outHash) {
        queue(s.up, { t: 'hash', tick: s.outHash.tick, h: s.outHash.h });
        s.outHash = null;
      }
      if (s.eng.tick !== s.lastSentTick) {
        s.lastSentTick = s.eng.tick;
        const c = s.bot(s.eng);
        if (c) {
          queue(s.up, { t: 'cmd', c: [c.flip, 0, 0, c.ff] });
          s.net.noteSent();
        }
      }
      s.burst = Math.max(s.burst, s.up.length - sentBefore);
      // ... then the jump when far behind, then the ladder
      const back = s.net.backlog(s.eng.tick);
      if (back > JUMP_BACKLOG) {
        const until = s.eng.tick + back - 6;
        while (s.eng.tick < until) {
          const c = s.net.take(s.eng.tick);
          if (!c) break;
          step(s, c);
        }
        s.acc = 0;
        if (s === reload) reloadCaughtUp = s.eng.tick;
        continue;
      }
      s.acc += ((16 * TICK_RATE) / 1000) * catchUpRate(back);
      for (let n = 0; s.acc >= 1 && n < 40; n++) {
        const c = s.net.take(s.eng.tick);
        if (!c) {
          s.acc = 0;
          break;
        }
        step(s, c);
        s.acc -= 1;
      }
    }
  }
  return { room, kept, sides, reloadCaughtUp, ms: now - t0 };
}

describe('an online match through the relay, start to end', () => {
  it('plays to a result both seats agree on, and the replay the room keeps plays back to it', () => {
    const r = playOnline({ bots: 'scripted', reloadAt: 90_000 });
    const [a, b] = r.sides as [Side, Side];
    expect(r.room.gone).toBe(true);
    expect(a.eng.result).not.toBeNull();
    expect(b.eng.result).toEqual(a.eng.result);
    expect([a.agree, b.agree]).toEqual([true, true]);
    expect(r.room.desync).toBeNull();
    // a checkpoint agreed nearly every second, the reload's catch-up included
    expect(r.room.checks.length).toBeGreaterThan(a.eng.result!.tick / HASH_EVERY - 10);
    // the reload played a minute and a half of match in one frame, and the relay took every message
    expect(r.reloadCaughtUp).toBeGreaterThan(80 * TICK_RATE);
    for (const s of r.sides) {
      expect(s.refused).toBe(0);
      expect(s.burst).toBeLessThanOrEqual(2); // a hash and a tap
    }
    expect(r.kept).toHaveLength(1);
    const doc = r.kept[0]!;
    expect(doc.end).toBe('over');
    const run = new ReplayRun(doc.replay);
    expect(run.ok).toBe(true);
    expect(run.engine.result).toEqual(a.eng.result);
  }, 180_000);

  it('ends at the time limit when nobody plays, and both seats call it the same', () => {
    const r = playOnline({ bots: 'idle', jitter: 300 });
    const [a, b] = r.sides as [Side, Side];
    expect(a.eng.result?.reason).toBe('time');
    expect(a.eng.result!.tick).toBeGreaterThanOrEqual(a.eng.limitAt); // the intro comes before play time
    expect(b.eng.result).toEqual(a.eng.result);
    expect([a.agree, b.agree]).toEqual([true, true]);
    expect(r.kept).toHaveLength(1);
    expect(new ReplayRun(r.kept[0]!.replay).ok).toBe(true);
    for (const s of r.sides) expect(s.refused).toBe(0);
  });
});
