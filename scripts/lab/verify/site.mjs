// A folder of built files on a port, for the walks of this directory (0: one that nobody holds, `port`
// says which once it is open). The folder can be changed
// while the port stays: the same origin, so the same localStorage, first under one build and then
// under another (upgrade.mjs).

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wasm': 'application/wasm',
};

export class Site {
  constructor(port, root) {
    this.port = port;
    this.root = root;
    this.server = createServer((q, s) => this.answer(q, s));
  }

  open() {
    if (!existsSync(join(this.root, 'index.html'))) throw new Error(`no build in ${this.root}`);
    return new Promise((ok, fail) => {
      this.server.once('error', fail);
      this.server.listen(this.port, '127.0.0.1', () => {
        this.port = this.server.address().port;
        ok(this);
      });
    });
  }

  answer(q, s) {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const file = normalize(join(this.root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(normalize(this.root)) || !existsSync(file) || !statSync(file).isFile()) return void s.writeHead(404).end();
    s.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(s);
  }

  close() {
    this.server.closeAllConnections?.();
    return new Promise((ok) => this.server.close(ok));
  }
}
