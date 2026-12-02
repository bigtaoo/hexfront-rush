// What the relay's lobby keeps count of, so one sender cannot take it over: room codes (with a
// bound on the tries to find a free one), sockets and rooms per address, and the messages a
// socket may send per second. relay.ts owns the sockets; these are plain counters, so a test
// runs them without one.
//
// An address is the socket's, or behind a proxy (TRUST_PROXY=1) Cloudflare's CF-Connecting-IP
// (collector.ts addressOf). It is kept in memory while its sockets and rooms are open, never
// written down.
//
// Node runs this file as is (type stripping), so it uses erasable TypeScript only.

import crypto from 'node:crypto';

/** Open sockets one address may hold: a player needs one, but a school, an office or a carrier
 *  NAT puts many players behind one address. */
export const MAX_CONN_PER_ADDR = 32;
/** Open rooms one address may have created (a room it made and left closes with it). */
export const MAX_ROOMS_PER_ADDR = 16;
/** Open rooms in all: past this, `create` is refused. */
export const MAX_ROOMS = 2000;
/** Messages one socket may send in a second; past that they are dropped, and once the excess has
 *  piled up to CUT_TIMES as many (a burst of that in a second, or a steady rate over the share
 *  for long enough: dropped messages count too) the socket is cut off. A player sends a ping every 2 s, a hash a second (one a frame at
 *  most, however far a catch-up steps) and a command per tap, so this is far past a hand. */
export const MSG_PER_SEC = 60;
export const CUT_TIMES = 4;
/** Tries to draw a free code before giving up (32^4 codes: a miss is all but impossible). */
export const CODE_TRIES = 64;

export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A four-letter room code not `taken`, or null when CODE_TRIES draws found none. */
export function newCode(taken: (code: string) => boolean, rand: (n: number) => number = (n) => crypto.randomInt(n), tries = CODE_TRIES): string | null {
  for (let t = 0; t < tries; t++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[rand(CODE_CHARS.length)];
    if (!taken(c)) return c;
  }
  return null;
}

/** How many of something each key holds, each held to `cap`. */
export class Tally {
  private readonly n = new Map<string, number>();
  readonly cap: number;

  constructor(cap: number) {
    this.cap = cap;
  }
  /** Counts one more for `key`; false (and nothing counted) when it already holds `cap`. */
  take(key: string): boolean {
    const k = this.n.get(key) ?? 0;
    if (k >= this.cap) return false;
    this.n.set(key, k + 1);
    return true;
  }
  /** Gives one back. */
  give(key: string): void {
    const k = this.n.get(key) ?? 0;
    if (k <= 1) this.n.delete(key);
    else this.n.set(key, k - 1);
  }
  of(key: string): number {
    return this.n.get(key) ?? 0;
  }
  /** Keys holding anything (it forgets a key the moment it is back to zero). */
  get size(): number {
    return this.n.size;
  }
}

/** One socket's message rate, as a leaky bucket: every message pours one in, and it drains at
 *  perSec a second. A fixed one-second window would let nearly twice perSec through across the
 *  turn of a second; the bucket holds the rate over any second. */
export class Rate {
  private at = 0;
  private level = 0;
  readonly perSec: number;

  constructor(perSec = MSG_PER_SEC) {
    this.perSec = perSec;
  }
  /** Counts a message at `now` (ms): 'ok'; 'drop' past perSec in the bucket (the message is
   *  ignored); 'cut' past CUT_TIMES that (the socket is closed). A dropped message still pours
   *  in, so a sender that keeps over the share fills the bucket and is cut in time: at twice the
   *  share, after CUT_TIMES seconds. */
  hit(now: number): 'ok' | 'drop' | 'cut' {
    this.level = Math.max(0, this.level - ((now - this.at) * this.perSec) / 1000) + 1;
    this.at = now;
    return this.level <= this.perSec ? 'ok' : this.level <= this.perSec * CUT_TIMES ? 'drop' : 'cut';
  }
}
