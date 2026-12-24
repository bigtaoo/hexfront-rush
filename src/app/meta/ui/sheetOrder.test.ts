// The order the meta screens' style sheets come in (D594): the shared pieces before any screen made of
// them, in one file. Two rules that weigh the same are settled by it, and only the built page shows it
// when it is wrong. styles.mjs compares the two pages in a browser; this holds what the order rests on.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { metaCss } from '../../../../scripts/metaCss.mjs';

const ROOT = fileURLToPath(new URL('../../../..', import.meta.url)), SRC = join(ROOT, 'src');
const name = (file: string): string => relative(SRC, file).replace(/\\/g, '/');
const SHARED = ['app/meta/ui/kit.css', 'app/meta/ui/parts.css', 'app/meta/ui/shell.css'];
const files = readdirSync(SRC, { recursive: true }).map((f) => join(SRC, String(f)));
const sheets = files.filter((f) => f.endsWith('.css'));

/** What a file has run before itself, in order: its imports without the types. */
const STATIC = /^(?:import|export)\s+(?!type\b)(?:[^'";]*?\bfrom\s+)?'(\.[^']+)'/gm;
const imports = (file: string): string[] => (file.endsWith('.css') ? [] : [...readFileSync(file, 'utf8').matchAll(STATIC)].flatMap((m) => {
  const at = join(dirname(file), m[1]!);
  return [at, `${at}.ts`, join(at, 'index.ts')].filter((f) => existsSync(f) && /\.(ts|css)$/.test(f)).slice(0, 1);
}));

/** `file` and all it brings in, in the order they run when it is the first thing loaded. */
function order(file: string): string[] {
  const seen = new Set<string>(), out: string[] = [];
  const walk = (f: string): void => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const next of imports(f)) walk(next);
    out.push(f);
  };
  walk(file);
  return out;
}

describe('the meta style sheets', () => {
  it('go into one file, and no other sheet with them', () => {
    expect(sheets.length).toBeGreaterThan(20);
    for (const f of sheets) for (const id of [f, f.replace(/\\/g, '/'), `${f.replace(/\\/g, '/')}?used`]) expect([name(f), metaCss(id)]).toEqual([name(f), name(f).startsWith('app/meta/') ? 'meta' : undefined]);
    expect(metaCss(join(SRC, 'app/meta/ui/el.ts'))).toBeUndefined();
  });

  it('in both builds', () => {
    for (const config of ['vite.config.js', 'vite.playgama.config.js']) expect(readFileSync(join(ROOT, config), 'utf8')).toContain('manualChunks: metaCss');
  });

  it('have the shared pieces first in every chunk the first load can ask for', () => {
    // a chunk of the home's own, a panel's, comes after the home and its sheets
    const first = order(join(SRC, 'app/boot.ts'));
    expect(first.filter((f) => f.endsWith('.css'))).toEqual([]);
    const doors = first.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?<!typeof )\bimport\('(\.[^']+)'\)/g)].map((m) => `${join(dirname(f), m[1]!)}.ts`));
    const styled = [...new Set(doors)].map((f) => [name(f), order(f).filter((x) => x.endsWith('.css')).map(name)] as const).filter(([, css]) => css.length);
    expect(styled.map(([f]) => f).sort()).toEqual(['app/meta/arena/ClimbStrip.ts', 'app/meta/elite/EliteParts.ts', 'app/meta/home/HomeScreen.ts', 'app/meta/rewards/ResultStrip.ts']);
    for (const [f, css] of styled) expect([f, css.slice(0, 3)]).toEqual([f, SHARED]);
  });
});
