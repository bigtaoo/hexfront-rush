// The dev server's shelf for the game's own recordings (replayDisk.ts): what it takes, where it
// writes, pruning, listing newest first, and the routes the game and `npm run replay` use.

import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { diskHandler, listDisk, NAME, writeRecord } from './replayDisk.ts';

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), 'hf-rec-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const rec = (id: string, over: Record<string, unknown> = {}) =>
  JSON.stringify({ kind: 'hexfront-replay', id, at: 1, build: 'b', mode: 'solo', label: 'quick', team: 1, end: 'won', replay: { v: 22 }, ...over });

/** Calls the handler as connect would, mounted at /__replays; the reply's code and body. */
function call(h: ReturnType<typeof diskHandler>, method: string, url: string, body = ''): Promise<{ code: number; body: string; next: boolean }> {
  return new Promise((done) => {
    const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, url });
    let code = 0;
    const res = {
      writeHead: (c: number) => (code = c),
      end: (b: string) => done({ code, body: b, next: false }),
    };
    h(req as never, res as never, () => done({ code: 0, body: '', next: true }));
  });
}

describe('the recordings on disk', () => {
  it('writes a record under its id, replacing the same id, and refuses what is not one', () => {
    const d = tmp();
    expect(writeRecord(d, rec('20261130-120000-solo-quick-ab12'))).toEqual({ name: '20261130-120000-solo-quick-ab12.json' });
    expect(writeRecord(d, rec('20261130-120000-solo-quick-ab12', { end: 'quit' }))).toEqual({ name: '20261130-120000-solo-quick-ab12.json' });
    expect(readdirSync(d)).toEqual(['20261130-120000-solo-quick-ab12.json']);
    expect(writeRecord(d, '{')).toEqual({ error: 'not JSON' });
    expect(writeRecord(d, rec('../../etc/passwd'))).toEqual({ error: 'not a recording' });
    expect(writeRecord(d, rec('x', { kind: 'other' }))).toEqual({ error: 'not a recording' });
    expect(writeRecord(d, rec('x', { replay: null }))).toEqual({ error: 'not a recording' });
    expect(NAME.test('a/b')).toBe(false);
    expect(NAME.test('.hidden')).toBe(false);
  });

  it('keeps the newest, listing them newest first', () => {
    const d = tmp();
    for (let i = 0; i < 5; i++) {
      writeRecord(d, rec(`r${i}`), 3);
      utimesSync(join(d, `r${i}.json`), 1000 + i, 1000 + i);
    }
    expect(listDisk(d).map((f) => f.name)).toEqual(['r4.json', 'r3.json', 'r2.json']);
    expect(listDisk(join(d, 'none'))).toEqual([]);
  });

  it('serves the list, a file, and takes a POST', async () => {
    const d = tmp();
    const h = diskHandler(d);
    expect(await call(h, 'POST', '/', rec('m1'))).toMatchObject({ code: 200, body: '{"name":"m1.json"}' });
    expect(await call(h, 'POST', '/', 'nope')).toMatchObject({ code: 400 });
    const list = await call(h, 'GET', '/');
    expect((JSON.parse(list.body) as { name: string }[]).map((f) => f.name)).toEqual(['m1.json']);
    const one = await call(h, 'GET', '/m1.json');
    expect(JSON.parse(one.body)).toMatchObject({ id: 'm1', kind: 'hexfront-replay' });
    expect(await call(h, 'GET', '/m1')).toMatchObject({ code: 200 });
    expect(await call(h, 'GET', '/nope')).toMatchObject({ code: 404 });
    expect(await call(h, 'GET', '/..%2Fsecret')).toMatchObject({ code: 400 });
    expect(await call(h, 'DELETE', '/m1')).toMatchObject({ next: true });
  });

  it('a name that does not decode, or a disk that refuses the write, is an answer, not a crash', async () => {
    const d = tmp();
    expect(await call(diskHandler(d), 'GET', '/%E0%A4%A')).toMatchObject({ code: 400 });
    // the folder's path is a file: mkdir throws inside the request's 'end' callback
    const blocked = join(d, 'file');
    writeFileSync(blocked, 'x');
    const r = await call(diskHandler(blocked), 'POST', '/', rec('m2'));
    expect(r.code).toBe(500);
    expect(JSON.parse(r.body)).toHaveProperty('error');
  });
});
