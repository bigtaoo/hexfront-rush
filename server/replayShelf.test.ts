// The relay's replay shelf (replayShelf.ts): what an upload must look like, keeping, replacing,
// pruning and capping the files, and reading them back for `npm run replays`.

import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Replay } from '../src/sim/replay.ts';
import { playMatch } from '../src/test/scriptedPlayer.ts';
import { cleanUpload, KEEP_DAYS, readShelf, ReplayShelf, type ShelfDoc } from './replayShelf.ts';

const m = playMatch(2024);
const rep = m.engine.makeReplay(m.log);
const DAY = 24 * 3600_000;
const NOW = Date.UTC(2026, 10, 9);

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), 'hf-shelf-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const upload = (over: Record<string, unknown> = {}) => ({ id: 'a1b2c3d4e5f60718', end: 'won', build: '0.4.0', platform: 'web', replay: rep, ...over });
const doc = (id: string, at: number, replay: Replay = rep): ShelfDoc => ({ id, kind: 'solo', end: 'won', at, replay });
const quiet = () => {};

describe('cleanUpload', () => {
  it('keeps a solo match under its own id', () => {
    expect(cleanUpload(upload(), NOW)).toEqual({ id: 's-a1b2c3d4e5f60718', kind: 'solo', end: 'won', at: NOW, build: '0.4.0', platform: 'web', replay: rep });
    // a build or platform that is not a short plain string is left out, not refused
    const d = cleanUpload(upload({ build: 'x'.repeat(41), platform: 'a\nb' }), NOW)!;
    expect(d.build).toBeUndefined();
    expect(d.platform).toBeUndefined();
  });

  it('refuses whatever is not a solo match', () => {
    const online = { ...rep, config: { ...rep.config, aiRed: false } };
    const ai = { ...rep, config: { ...rep.config, aiBlue: true } };
    for (const bad of [
      null,
      'x',
      upload({ id: 'short' }),
      upload({ id: '../../etc/passwd' }),
      upload({ end: 'over' }),
      upload({ replay: { ...rep, log: 'x' } }),
      upload({ replay: online }),
      upload({ replay: ai }),
      upload({ replay: { ...rep, endTick: 0, log: [], checks: [] } }),
    ])
      expect(cleanUpload(bad, NOW)).toBeNull();
  });
});

describe('ReplayShelf', () => {
  it('keeps a replay per id, a later one replacing the earlier, and reads them back', async () => {
    const dir = tmp();
    const shelf = new ReplayShelf(dir, undefined, quiet);
    expect(await shelf.put(doc('s-one', NOW - 2000))).toBe(true);
    expect(await shelf.put(doc('s-two', NOW - 1000))).toBe(true);
    expect(await shelf.put({ ...doc('s-one', NOW), end: 'quit' })).toBe(true);
    expect(shelf.count).toBe(2);
    expect(readdirSync(dir).sort()).toEqual(['s-one.json.gz', 's-two.json.gz']);
    const back = readShelf(dir, quiet);
    expect(back.map((d) => [d.id, d.end])).toEqual([
      ['s-two', 'won'],
      ['s-one', 'quit'],
    ]);
    expect(back[0]!.replay).toEqual(rep);
    // a restarted relay finds them, dated as they came
    const again = new ReplayShelf(dir, undefined, quiet);
    expect(again.count).toBe(2);
    expect(again.bytes).toBe(shelf.bytes);
    expect(again.prune(NOW + KEEP_DAYS * DAY - 500)).toBe(1);
    expect(readdirSync(dir)).toEqual(['s-one.json.gz']);
  });

  it('lets the later of two puts of an id win, whichever finishes zipping first', async () => {
    const dir = tmp();
    const shelf = new ReplayShelf(dir, undefined, quiet);
    // the earlier is the bigger, so it is the one still zipping when the later is written
    const long = { ...rep, log: [...rep.log, ...rep.log, ...rep.log] };
    const both = await Promise.all([shelf.put(doc('s-one', NOW - 1000, long)), shelf.put({ ...doc('s-one', NOW), end: 'quit' })]);
    expect(both).toEqual([true, true]);
    expect(readShelf(dir, quiet).map((d) => d.end)).toEqual(['quit']);
    // nor does one that finishes after the file was pruned bring it back
    const p = shelf.put(doc('s-two', NOW - (KEEP_DAYS + 1) * DAY));
    await shelf.put(doc('s-two', NOW - (KEEP_DAYS + 1) * DAY));
    shelf.prune(NOW);
    await p;
    expect(readdirSync(dir)).toEqual(['s-one.json.gz']);
  });

  it('clears the half file a stop between the write and the rename left', () => {
    const dir = tmp();
    writeFileSync(join(dir, 's-one.json.gz.tmp'), 'half');
    const shelf = new ReplayShelf(dir, undefined, quiet);
    expect(shelf.count).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('drops the replays older than KEEP_DAYS', async () => {
    const shelf = new ReplayShelf(tmp(), undefined, quiet);
    await shelf.put(doc('s-old', NOW - (KEEP_DAYS + 1) * DAY));
    await shelf.put(doc('s-new', NOW - DAY));
    expect(shelf.prune(NOW)).toBe(1);
    expect(shelf.count).toBe(1);
    expect(shelf.prune(NOW)).toBe(0);
  });

  it('makes room by dropping the oldest, and refuses one that alone is too big', async () => {
    const dir = tmp();
    const probe = new ReplayShelf(tmp(), undefined, quiet);
    await probe.put(doc('s-x', NOW));
    const one = probe.bytes;
    const logged: unknown[][] = [];
    const shelf = new ReplayShelf(dir, one * 2 + one / 2, (...a) => logged.push(a));
    await shelf.put(doc('s-a', NOW - 3000));
    await shelf.put(doc('s-b', NOW - 2000));
    await shelf.put(doc('s-c', NOW - 1000));
    expect(readdirSync(dir).sort()).toEqual(['s-b.json.gz', 's-c.json.gz']);
    expect(logged.flat().join(' ')).toMatch(/dropped 1/);
    // replacing one in place needs no room
    await shelf.put({ ...doc('s-b', NOW), end: 'quit' });
    expect(shelf.count).toBe(2);
    const tiny = new ReplayShelf(tmp(), 100, quiet);
    expect(await tiny.put(doc('s-big', NOW))).toBe(false);
    expect(tiny.count).toBe(0);
  });

  it('holds one sender to its share of a full shelf, and drops its own oldest first', async () => {
    const probe = new ReplayShelf(tmp(), undefined, quiet);
    await probe.put(doc('s-x', NOW));
    const one = probe.bytes;
    // room for 8; one sender may fill 2 before its own go first
    const dir = tmp();
    const shelf = new ReplayShelf(dir, Math.floor(one * 8.5), quiet);
    for (let i = 0; i < 6; i++) await shelf.put(doc(`s-other${i}`, NOW - 10000 + i), `10.0.0.${i}`);
    for (let i = 0; i < 12; i++) await shelf.put(doc(`s-spam${String(i).padStart(2, '0')}`, NOW - 5000 + i), '6.6.6.6');
    const left = readdirSync(dir).map((f) => f.slice(0, -8)).sort();
    // every other sender's replay is still there, older as they are; the spammer keeps its newest
    expect(left.filter((n) => n.startsWith('s-other'))).toHaveLength(6);
    expect(left.filter((n) => n.startsWith('s-spam'))).toEqual(['s-spam10', 's-spam11']);
  });

  it('makes a sender already past its share give way before anyone else', async () => {
    const probe = new ReplayShelf(tmp(), undefined, quiet);
    await probe.put(doc('s-x', NOW));
    const one = probe.bytes;
    const dir = tmp();
    const shelf = new ReplayShelf(dir, Math.floor(one * 4.5), quiet);
    // a shelf with room for 4: the oldest is a quiet sender's, then three from one address
    await shelf.put(doc('s-quiet', NOW - 9000), 'q');
    for (let i = 0; i < 3; i++) await shelf.put(doc(`s-loud${i}`, NOW - 8000 + i), 'l');
    await shelf.put(doc('s-new', NOW), 'n');
    expect(readdirSync(dir).sort()).toEqual(['s-loud1.json.gz', 's-loud2.json.gz', 's-new.json.gz', 's-quiet.json.gz']);
  });

  it('stops dropping a sender first once it is back within its share', async () => {
    // before, who was past their share was decided once, so a big upload took a sender's replays
    // down to well under its share while older ones of everyone else stayed
    const probe = new ReplayShelf(tmp(), undefined, quiet);
    await probe.put(doc('s-x', NOW));
    const one = probe.bytes;
    // `one` is whatever match playMatch(2024) plays on this engine, so the big replay is sized
    // against it, aiming at three of them: a fixed count drifts out of the band below whenever the
    // engine makes that match longer or shorter (3000 commands did at engine v25)
    const bigOf = (n: number) => ({ ...doc('s-big', NOW), replay: { ...rep, cmds: Array.from({ length: n }, (_, i) => [i, 1, i % 40, 0, 0, 0]) } });
    const sizeOf = async (n: number) => {
      const s = new ReplayShelf(tmp(), undefined, quiet);
      await s.put(bigOf(n));
      return s.bytes;
    };
    let n = 1000;
    for (let k = 0; k < 3; k++) n = Math.max(100, Math.round((n * 3 * one) / (await sizeOf(n))));
    const big = bigOf(n);
    await probe.put(big);
    const bigBytes = probe.bytes - one;
    expect(bigBytes / one).toBeGreaterThan(1.5);
    expect(bigBytes / one).toBeLessThan(5.5);
    // full with eight; the big one needs two of them gone; a share is between two and three
    const dir = tmp();
    const shelf = new ReplayShelf(dir, Math.floor(one * 6.5 + bigBytes), quiet);
    for (let i = 0; i < 5; i++) await shelf.put(doc(`s-other${i}`, NOW - 10000 + i), `10.0.0.${i}`);
    for (let i = 0; i < 3; i++) await shelf.put(doc(`s-loud${i}`, NOW - 5000 + i), 'l');
    expect(shelf.count).toBe(8);
    await shelf.put(big, 'n');
    const left = readdirSync(dir).map((f) => f.slice(0, -8)).sort();
    expect(left).toEqual(['s-big', 's-loud1', 's-loud2', 's-other1', 's-other2', 's-other3', 's-other4']);
  });

  it('lets the later of two puts of one match win, whichever zips first', async () => {
    const dir = tmp();
    const shelf = new ReplayShelf(dir, undefined, quiet);
    const big = { ...doc('s-race', NOW - 1), replay: { ...rep, cmds: Array.from({ length: 5000 }, (_, i) => [i, 1, i % 40, 0, 0, 0]) } };
    const first = shelf.put(big);
    const second = shelf.put({ ...doc('s-race', NOW), end: 'quit' });
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(readShelf(dir, quiet).map((d) => d.end)).toEqual(['quit']);
  });

  it('reads plain .json files too, and skips what does not read', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'console.json'), JSON.stringify(rep));
    writeFileSync(join(dir, 'doc.json'), JSON.stringify(doc('s-doc', NOW)));
    writeFileSync(join(dir, 'junk.json'), '{"no":1}');
    writeFileSync(join(dir, 'broken.json.gz'), 'not gzip');
    writeFileSync(join(dir, 'notes.txt'), 'hello');
    const skipped: string[] = [];
    const docs = readShelf(dir, (s) => skipped.push(s));
    expect(docs.map((d) => [d.id, d.kind]).sort()).toEqual([
      ['console', 'solo'],
      ['s-doc', 'solo'],
    ]);
    expect(skipped.join('\n')).toMatch(/skipped junk\.json/);
    expect(skipped.join('\n')).toMatch(/skipped broken\.json\.gz/);
    expect(skipped).toHaveLength(2);
  });
});
