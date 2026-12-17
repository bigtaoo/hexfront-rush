// A static server for a built game (dist/), optionally on a slow line: every response waits a round
// trip before its first byte, and all responses together share one line of `kbps` (each open one an
// equal share, as connections on a real line roughly do). What a host would compress (code, json,
// html, css) goes out gzipped when the browser asks, as the Playgama and web hosts send it;
// /assets/ is cached for good, as public/_headers asks. Every request is logged with when it
// started and ended (ms from the server's start), for slowOpen.mjs (D184's way, kept, D323).
// `kbps: 0` is a plain fast server (storeShots.mjs).

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
};
const SQUEEZE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt']);
/** How often the line hands out its bytes, ms. */
const SLICE_MS = 10;

/** The server. */
export class SlowServer {
  /** `dir`: the built game; `kbps`: the line in kilobits a second (0: no limit); `rtt`: ms before
   *  each response's first byte. */
  constructor(dir, kbps = 0, rtt = 0) {
    this.dir = normalize(dir);
    this.bytesPerMs = (kbps * 1000) / 8 / 1000;
    this.rtt = rtt;
    this.log = [];
    this.open = new Set();
    this.zipped = new Map();
    this.t0 = Date.now();
    this.timer = null;
    this.carry = 0;
    this.http = createServer((req, res) => this.serve(req, res));
  }

  listen(port) {
    return new Promise((ok, fail) => {
      this.http.once('error', fail);
      this.http.listen(port, '127.0.0.1', () => ok(this));
    });
  }

  close() {
    clearInterval(this.timer);
    this.timer = null;
    for (const o of this.open) o.res.destroy();
    this.open.clear();
    this.http.closeAllConnections?.();
    return new Promise((ok) => this.http.close(() => ok()));
  }

  now() {
    return Date.now() - this.t0;
  }

  file(url) {
    const path = decodeURIComponent(url.split('?')[0]);
    const p = normalize(join(this.dir, path === '/' ? 'index.html' : path));
    if (!p.startsWith(this.dir + sep) && p !== this.dir) return null;
    return existsSync(p) && statSync(p).isFile() ? p : null;
  }

  serve(req, res) {
    const entry = { path: req.url, start: this.now(), end: -1, bytes: 0, status: 200 };
    this.log.push(entry);
    const p = this.file(req.url);
    if (!p) {
      entry.status = 404;
      entry.end = this.now();
      res.writeHead(404).end();
      return;
    }
    const ext = extname(p).toLowerCase();
    let body = readFileSync(p);
    const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream' };
    if (SQUEEZE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      if (!this.zipped.has(p)) this.zipped.set(p, gzipSync(body, { level: 6 }));
      body = this.zipped.get(p);
      headers['content-encoding'] = 'gzip';
    }
    headers['content-length'] = body.length;
    headers['cache-control'] = req.url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    entry.bytes = body.length;
    const go = () => {
      res.writeHead(200, headers);
      if (req.method === 'HEAD') {
        entry.end = this.now();
        res.end();
      } else if (this.bytesPerMs <= 0) {
        res.end(body, () => (entry.end = this.now()));
      } else this.queue({ res, body, off: 0, entry });
    };
    if (this.rtt > 0) setTimeout(go, this.rtt);
    else go();
  }

  queue(o) {
    o.res.on('close', () => this.open.delete(o));
    this.open.add(o);
    if (!this.timer) {
      let last = Date.now();
      this.timer = setInterval(() => {
        const t = Date.now();
        this.pour(t - last);
        last = t;
      }, SLICE_MS);
    }
  }

  /** `ms` worth of the line, shared out evenly among the open responses. */
  pour(ms) {
    if (this.open.size === 0) {
      clearInterval(this.timer);
      this.timer = null;
      this.carry = 0;
      return;
    }
    let budget = this.carry + this.bytesPerMs * ms;
    let left = [...this.open];
    while (budget >= 1 && left.length > 0) {
      const share = Math.max(1, Math.floor(budget / left.length));
      const next = [];
      for (const o of left) {
        const n = Math.min(share, o.body.length - o.off, Math.floor(budget));
        if (n <= 0) continue;
        o.res.write(o.body.subarray(o.off, o.off + n));
        o.off += n;
        budget -= n;
        if (o.off >= o.body.length) {
          this.open.delete(o);
          o.res.end(() => (o.entry.end = this.now()));
        } else next.push(o);
      }
      if (next.length === left.length && share === 1) break;
      left = next;
    }
    this.carry = Math.min(budget, this.bytesPerMs * SLICE_MS);
  }
}
