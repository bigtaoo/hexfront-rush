// Hexfront Rush lockstep relay + static file server for the built game (dist/).
//   npm run build && node server/relay.ts [port]     (default 8787; PORT env also works)
// Open http://localhost:8787/ in two tabs, press Online, create a room in one, join with its code
// in the other. In development `npm run dev` serves the game on 5207 and its pages connect here on 8787.
// Anything that can host Node can host this; the game page points at it with
// ?server=wss://host[:port].
//
// The relay is deliberately dumb: it never runs the sim. Per room it owns a FrameBroadcast
// (frame clock + command log), stamps each command with the sender's seat and the next open
// frame, and broadcasts closed frames every 100 ms. Clients report state hashes at checkpoints;
// with two players there is no majority, so any mismatch is reported to both as a desync.
// A seat that stays offline for FORFEIT_MS gets a forfeit command injected on its behalf.
//
// It also keeps replays (server/collector.ts): each online match, recorded from its frames with
// the hashes both seats agreed on as checkpoints (a desync keeps both seats' hashes), and the
// solo matches the game posts to /r. They go to REPLAY_DIR (default data/replays; `off` keeps
// none) for `npm run replays`.
//
// This file is the sockets and the lobby of codes: what a room itself does is room.ts, the
// lobby's counters are lobby.ts, and serving dist/ is staticFiles.ts, so all of them can be
// tested without a relay running. One address holds at most MAX_CONN_PER_ADDR sockets and
// MAX_ROOMS_PER_ADDR rooms it made (TRUST_PROXY=1: the address is CF-Connecting-IP, as for the
// collector), a socket's messages past MSG_PER_SEC a second are ignored (past CUT_TIMES that,
// the socket is cut), and a room nobody joins closes after WAIT_ROOM_MS.
//
// Node runs this file as is (built-in type stripping), so it uses erasable TypeScript only.

import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { FB_BATCH_MS } from '../src/net/frameBroadcast.ts';
import { addressOf, Collector } from './collector.ts';
import { MAX_CONN_PER_ADDR, MAX_ROOMS, MAX_ROOMS_PER_ADDR, newCode, Rate, Tally } from './lobby.ts';
import { ReplayShelf } from './replayShelf.ts';
import { Room, send, type Client, type Msg, type RoomHost } from './room.ts';
import { serveStatic, urlPath } from './staticFiles.ts';

const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MAX_MSG = 4096;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';

/** A socket, with the address it is charged to and its message rate. */
type Sock = Client & { addr: string; rate: Rate };

const rooms = new Map<string, Room>();
/** Sockets open per address, rooms made per address, and who made each open room. */
const conns = new Tally(MAX_CONN_PER_ADDR);
const made = new Tally(MAX_ROOMS_PER_ADDR);
const madeBy = new Map<string, string>();

const server = http.createServer((req, res) => {
  const p = urlPath(req.url);
  if (p === null) {
    // a URL that is not a path (a broken escape, a NUL): answered, never thrown (staticFiles.ts)
    res.writeHead(400);
    res.end();
    return;
  }
  if (collector?.handle(req, res, p)) return;
  if (p === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: 1, rooms: rooms.size }));
    return;
  }
  serveStatic(ROOT, p, res);
});

const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
const int = (v: unknown): number => (Number.isSafeInteger(v) ? (v as number) : 0);

const REPLAY_DIR = process.env.REPLAY_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'replays');
const collector =
  REPLAY_DIR === 'off' ? null : new Collector(new ReplayShelf(REPLAY_DIR, Number(process.env.REPLAY_BYTES) || undefined, log), log, {
        trustProxy: TRUST_PROXY,
        contact: process.env.PRIVACY_CONTACT,
      });

/** What every room here is given: the wall clock, the console, the lobby to tell when it is gone
 *  (which gives its maker's place back), and the replay shelf. A started room is beaten by a
 *  timer that stops with the room. */
const host: RoomHost = {
  now: Date.now,
  log,
  closed: (code) => {
    rooms.delete(code);
    const by = madeBy.get(code);
    if (by === undefined) return;
    madeBy.delete(code);
    made.give(by);
  },
  keep: collector ? (doc, src) => collector.shelf.put(doc, src) : null,
  armed: (room) => {
    const timer = setInterval(() => {
      if (!room.pulse()) clearInterval(timer);
    }, FB_BATCH_MS);
  },
};

function onMessage(ws: Sock, m: Msg): void {
  const room = ws.room;
  switch (m.t) {
    case 'ping':
      send(ws, { t: 'pong', ts: m.ts });
      return;
    case 'create': {
      if (room) return;
      // too many rooms, from this address or in all, or no free code: the client says the
      // server cannot be reached, which for the player is what it amounts to
      const code = rooms.size < MAX_ROOMS && made.of(ws.addr) < made.cap ? newCode((c) => rooms.has(c)) : null;
      if (!code) {
        send(ws, { t: 'error', code: 'busy' });
        return;
      }
      made.take(ws.addr);
      const r = new Room(code, host);
      r.ev = int(m.ev);
      r.src = ws.addr;
      rooms.set(r.code, r);
      madeBy.set(r.code, ws.addr);
      r.join(ws);
      log('room', r.code, 'created');
      return;
    }
    case 'join': {
      if (room) return;
      const r = rooms.get(String(m.code || '').toUpperCase());
      if (!r || r.started()) {
        send(ws, { t: 'error', code: 'no_room' });
        return;
      }
      if (int(m.ev) !== r.ev) {
        send(ws, { t: 'error', code: 'version' });
        return;
      }
      r.join(ws);
      return;
    }
    case 'resume': {
      // a socket resumes into one room only: resuming out of a room it already sits in would
      // leave that seat holding this socket, online for ever, and the room would never be reaped
      if (room) return;
      const r = rooms.get(String(m.code || '').toUpperCase());
      const seat = int(m.seat);
      if (!r || !r.started() || (seat !== 1 && seat !== 2) || !r.seats[seat] || r.seats[seat]!.token !== m.token) {
        send(ws, { t: 'error', code: 'no_resume' });
        return;
      }
      r.resume(ws, seat, m.have);
      return;
    }
    case 'leave':
      if (room) {
        const seat = ws.seat!;
        if (room.started()) room.forfeit(seat);
        room.onClose(seat);
        ws.room = null;
      }
      return;
  }
  if (!room) return;
  const seat = ws.seat!;
  if (m.t === 'cmd') room.onCmd(seat, m);
  else if (m.t === 'hash') room.onHash(seat, m);
  else if (m.t === 'over') room.onOver(seat, m);
}

const wss = new WebSocketServer({ server, maxPayload: MAX_MSG });
wss.on('connection', (sock, req) => {
  const ws = sock as Sock;
  ws.addr = addressOf(req, TRUST_PROXY);
  if (!conns.take(ws.addr)) {
    // 1013 "try again later": this address has its share of sockets open
    ws.close(1013, 'busy');
    return;
  }
  ws.rate = new Rate();
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  ws.on('message', (data) => {
    const rate = ws.rate.hit(Date.now());
    // far past what a hand sends, a script: cut off (its seat goes offline and can resume)
    if (rate === 'cut') {
      ws.terminate();
      return;
    }
    let m: Msg;
    try {
      m = JSON.parse(String(data)) as Msg;
    } catch {
      return;
    }
    if (!m || typeof m.t !== 'string') return;
    // past it: ignored, except a tap, which the client counts as sent and never sends again
    // (the room already takes one command per seat per frame, and none past CMD_AHEAD)
    if (rate === 'drop' && m.t !== 'cmd') return;
    onMessage(ws, m);
  });
  ws.on('close', () => {
    conns.give(ws.addr);
    if (ws.room) ws.room.onClose(ws.seat!);
  });
});

// drop dead sockets (laptop lid closed etc.) so the seat goes offline and can resume, and close
// rooms nobody has joined in WAIT_ROOM_MS (a started room is reaped by its own pulse)
setInterval(() => {
  for (const r of [...rooms.values()]) if (!r.started()) r.sweep();
  for (const sock of wss.clients) {
    const ws = sock as Client;
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 10000);

server.listen(PORT, () => log('Hexfront relay on http://localhost:' + PORT));
