import { describe, expect, it } from 'vitest';
import { CODE_STARTS, codeFiles, codeMetaTag } from '../../scripts/codeMeta.mjs';
import { CodeLoad, readCodeMeta } from './codeLoad';

/** An answer whose body comes in `parts` (byte counts). */
const answer = (parts: number[], headers: Record<string, string> = {}, status = 200): Response =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const n of parts) c.enqueue(new Uint8Array(n));
        c.close();
      },
    }),
    { status, headers },
  );

const BASE = 'https://portal.example/game/assets/index-x.js';

describe('the game’s code, counted in', () => {
  it('reads the sizes the build wrote, skipping anything that is not a name and a size', () => {
    expect(readCodeMeta('boot-a.js:100, WebGLRenderer-b.js:20')).toEqual([
      { name: 'boot-a.js', bytes: 100 },
      { name: 'WebGLRenderer-b.js', bytes: 20 },
    ]);
    expect(readCodeMeta('')).toEqual([]);
    expect(readCodeMeta(undefined)).toEqual([]);
    expect(readCodeMeta('assets/x.js:1,y.js,z.js:-3')).toEqual([]);
  });

  it('moves the bar with every piece of every file, next to the entry, and ends full', async () => {
    const asked: string[] = [];
    const bodies: Record<string, Response> = { 'boot-a.js': answer([30, 30, 40]), 'pixi-b.js': answer([50, 50]) };
    const seen: number[] = [];
    const files = [
      { name: 'boot-a.js', bytes: 100 },
      { name: 'pixi-b.js', bytes: 100 },
    ];
    const load = new CodeLoad(files, BASE, async (url) => {
      asked.push(url);
      return bodies[url.replace(/^.*\//, '')]!;
    }, null);
    await load.run((f) => seen.push(f));
    expect(asked).toEqual(['https://portal.example/game/assets/boot-a.js', 'https://portal.example/game/assets/pixi-b.js']);
    expect(seen.length).toBe(5);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(1);
  });

  it('counts a file that fails, comes back an error, or may not be kept, as in (its import will say)', async () => {
    const seen: number[] = [];
    const files = [
      { name: 'a.js', bytes: 10 },
      { name: 'b.js', bytes: 10 },
      { name: 'c.js', bytes: 10 },
    ];
    const load = new CodeLoad(files, BASE, async (url) => {
      if (url.endsWith('a.js')) throw new TypeError('Failed to fetch');
      if (url.endsWith('b.js')) return answer([10], {}, 404);
      return answer([10], { 'cache-control': 'no-store' });
    }, null);
    await load.run((f) => seen.push(f));
    expect(seen.at(-1)).toBe(1);
  });

  it('never runs past the size it was told, nor stops short when the file came smaller', async () => {
    const seen: number[] = [];
    await new CodeLoad([{ name: 'a.js', bytes: 10 }], BASE, async () => answer([8, 8]), null).run((f) => seen.push(f));
    expect(seen).toEqual([0.8, 1]);
    seen.length = 0;
    await new CodeLoad([{ name: 'a.js', bytes: 10 }], BASE, async () => answer([4]), null).run((f) => seen.push(f));
    expect(seen).toEqual([0.4, 1]);
  });

  it('does nothing without sizes (the dev server)', async () => {
    let asked = 0;
    await new CodeLoad([], BASE, async () => {
      asked++;
      return answer([]);
    }, null).run(() => asked++);
    expect(asked).toBe(0);
  });
});

describe('the build’s list of the game’s code', () => {
  const chunk = (fileName: string, code: string, more: Record<string, unknown> = {}) => ({ type: 'chunk', fileName, code, imports: [], ...more });

  it('names the game’s chunk and Pixi’s start chunks with their imports, less what the entry brings, by their bytes', () => {
    const bundle = {
      'assets/index-e.js': chunk('assets/index-e.js', 'e', { isEntry: true, imports: ['assets/shared-s.js'] }),
      'assets/shared-s.js': chunk('assets/shared-s.js', 's'),
      'assets/boot-b.js': chunk('assets/boot-b.js', 'bööt', { name: 'boot', isDynamicEntry: true, imports: ['assets/shared-s.js', 'assets/pixi-p.js'] }),
      'assets/pixi-p.js': chunk('assets/pixi-p.js', 'pp'),
      'assets/WebGLRenderer-w.js': chunk('assets/WebGLRenderer-w.js', 'www', { name: 'WebGLRenderer', isDynamicEntry: true }),
      'assets/lang-l.js': chunk('assets/lang-l.js', 'l', { name: 'lang', isDynamicEntry: true }),
    };
    const files = codeFiles(bundle);
    expect(files).toEqual([
      { name: 'WebGLRenderer-w.js', bytes: 3 },
      { name: 'boot-b.js', bytes: 6 },
      { name: 'pixi-p.js', bytes: 2 },
    ]);
    expect(CODE_STARTS[0]).toBe('boot');
    expect(readCodeMeta(/content="([^"]*)"/.exec(codeMetaTag(files))?.[1])).toEqual(files);
  });
});
