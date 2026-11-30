// The dev server's shelf for the game's own recordings (src/app/recorder.ts): every match played on
// `npm run dev` is written to data/local-replays/<id>.json (data/ is gitignored), so whoever
// debugs a match, a person or Claude, reads it from the file system: `npm run replay -- last`.
//
//   POST /__replays        a record ({kind: 'hexfront-replay', id, replay, ...}); the same id again
//                          replaces the file (a match saved when hidden, then at its end)
//   GET  /__replays        the files, newest first: [{name, size, mtime}]
//   GET  /__replays/<name> one file (the game's `?replay=<name>` loads it)
//
// Only the dev server mounts it (vite.config.js, configureServer): a build has no such route. The
// dev server listens on the LAN too, so a name is checked, a body capped and the folder pruned to
// DISK_KEEP files. Node runs this file as is (type stripping); Vite bundles it into its config.

import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import type http from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the files go, from the repo root. */
export const DISK_DIR = 'data/local-replays';
/** Files kept; the oldest go first. */
export const DISK_KEEP = 200;
/** The largest body read: a long match is tens of kilobytes. */
export const DISK_MAX = 4 * 1024 * 1024;
/** A file's name without `.json`: the record's id (recorder.ts recordId). */
export const NAME = /^[A-Za-z0-9][\w.-]{0,119}$/;

export interface DiskFile {
  name: string;
  size: number;
  mtime: number;
}

/** The folder's records, newest first. */
export function listDisk(dir: string): DiskFile[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const out: DiskFile[] = [];
  for (const name of names) {
    if (!name.endsWith('.json') || !NAME.test(name.slice(0, -5))) continue;
    try {
      const s = statSync(join(dir, name));
      out.push({ name, size: s.size, mtime: s.mtimeMs });
    } catch {
      /* gone meanwhile */
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime || (b.name < a.name ? -1 : 1));
}

/** Writes one record; its file name, or an error for the caller to answer with. */
export function writeRecord(dir: string, body: string, keep = DISK_KEEP): { name: string } | { error: string } {
  let doc: unknown;
  try {
    doc = JSON.parse(body);
  } catch {
    return { error: 'not JSON' };
  }
  const d = doc as { kind?: unknown; id?: unknown; replay?: unknown };
  if (!d || d.kind !== 'hexfront-replay' || typeof d.id !== 'string' || !NAME.test(d.id) || typeof d.replay !== 'object' || !d.replay) {
    return { error: 'not a recording' };
  }
  mkdirSync(dir, { recursive: true });
  const name = `${d.id}.json`;
  writeFileSync(join(dir, name), body);
  for (const old of listDisk(dir).slice(keep)) {
    try {
      unlinkSync(join(dir, old.name));
    } catch {
      /* gone meanwhile */
    }
  }
  return { name };
}

type Next = (err?: unknown) => void;

/** The connect middleware, mounted at /__replays (so `req.url` is what follows it). */
export function diskHandler(dir: string, keep = DISK_KEEP): (req: http.IncomingMessage, res: http.ServerResponse, next: Next) => void {
  const reply = (res: http.ServerResponse, code: number, body: string, type = 'application/json'): void => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };
  return (req, res, next) => {
    const path = (req.url ?? '/').split('?')[0]!;
    if (req.method === 'GET' && (path === '/' || path === '')) return reply(res, 200, JSON.stringify(listDisk(dir)));
    if (req.method === 'GET') {
      let name: string;
      try {
        name = decodeURIComponent(path.slice(1));
      } catch {
        return reply(res, 400, '{"error":"bad name"}'); // a stray % (URIError) would throw out of the server
      }
      const id = name.endsWith('.json') ? name.slice(0, -5) : name;
      if (!NAME.test(id)) return reply(res, 400, '{"error":"bad name"}');
      try {
        return reply(res, 200, readFileSync(join(dir, `${id}.json`), 'utf8'));
      } catch {
        return reply(res, 404, '{"error":"no such recording"}');
      }
    }
    if (req.method !== 'POST' || (path !== '/' && path !== '')) return next();
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > DISK_MAX) {
        reply(res, 413, '{"error":"too large"}');
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (size > DISK_MAX) return;
      // a throw here is outside connect's reach and would take the dev server down: a full or
      // read-only disk answers 500 instead (the game's sink only warns)
      let r: { name: string } | { error: string };
      try {
        r = writeRecord(dir, Buffer.concat(chunks).toString('utf8'), keep);
      } catch (err) {
        return reply(res, 500, JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
      }
      reply(res, 'error' in r ? 400 : 200, JSON.stringify(r));
    });
    req.on('error', () => {}); // a client gone mid-body: nothing to answer
  };
}

const root = fileURLToPath(new URL('..', import.meta.url));

/** The Vite plugin: the dev server only. */
export function replayDisk(dir = join(root, DISK_DIR)): { name: string; apply: 'serve'; configureServer(s: { middlewares: { use(path: string, fn: ReturnType<typeof diskHandler>): void } }): void } {
  return {
    name: 'hexfront-replay-disk',
    apply: 'serve',
    configureServer(s) {
      s.middlewares.use('/__replays', diskHandler(dir));
    },
  };
}
