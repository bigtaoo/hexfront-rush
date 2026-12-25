// The meta systems' words, held together the way i18n.test.ts holds the game's: every system says
// everything in all thirteen languages, with the same {placeholders}, under keys of its own. A new
// system needs no line here: its files are found (`<system>/lang/<code>.ts`).

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { faultReport } from '../../../shared/faultReport';
import { LANGS } from '../../../shared/i18n';
import { SYSTEM_IDS } from '../core/systems';
import { MetaLang, PACKS } from './MetaLang';
import { merge, tableOwner, type TableFiles } from './metaTable';

const FILES = import.meta.glob<{ default: Record<string, string> }>('../*/lang/*.ts', { eager: true }) as TableFiles;
const SRC = fileURLToPath(new URL('../../..', import.meta.url));

const bySystem = new Map<string, Map<string, Record<string, string>>>();
for (const [path, m] of Object.entries(FILES)) {
  // vite writes this very directory's own files as './lang/en.ts'
  const system = tableOwner(path.replace(/^\.\/lang/, '../ui/lang'));
  if (!bySystem.has(system)) bySystem.set(system, new Map());
  bySystem.get(system)!.set(/([a-z]+)\.ts$/.exec(path)![1]!, m.default);
}
const marks = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe('the meta string tables', () => {
  it('finds the kit\'s own', () => {
    expect([...bySystem.keys()]).toContain('ui');
  });

  for (const [system, tables] of bySystem) {
    it(`${system} has all thirteen languages`, () => {
      expect([...tables.keys()].sort()).toEqual([...LANGS].sort());
    });
    const en = tables.get('en') ?? {};
    it(`${system} keeps its keys under its own name`, () => {
      expect(Object.keys(en).filter((k) => !k.startsWith(`${system}.`))).toEqual([]);
    });
    for (const [code, table] of tables) {
      it(`${system}/${code} says what English says, with the same {placeholders}`, () => {
        expect(Object.keys(table).sort()).toEqual(Object.keys(en).sort());
        for (const key of Object.keys(en)) {
          expect([key, marks(table[key]!)]).toEqual([key, marks(en[key]!)]);
          expect([key, table[key]!.trim() === table[key] && table[key] !== '']).toEqual([key, true]);
          // pictures are icons (iconList.ts): an emoji is drawn by the phone, blue ones and all
          expect([key, /\p{Extended_Pictographic}/u.test(table[key]!)]).toEqual([key, false]);
        }
      });
    }
  }

  it('names every system', () => {
    const en = bySystem.get('ui')!.get('en')!;
    expect(SYSTEM_IDS.map((s) => `ui.sys.${s}`).filter((k) => !(k in en))).toEqual([]);
  });

  it('has every key the source asks for', () => {
    const all = merge(FILES);
    const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? sources(`${dir}/${f.name}`) : f.name.endsWith('.ts') && !f.name.endsWith('.test.ts') ? [`${dir}/${f.name}`] : []);
    const asked = sources(SRC).flatMap((p) => [...readFileSync(p, 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').matchAll(/\bM\(\s*'([\w.]+)'/g)].map((m) => m[1]!));
    expect(asked.length).toBeGreaterThan(30);
    expect([...new Set(asked)].filter((k) => !(k in all))).toEqual([]);
  });
});

describe('MetaLang', () => {
  const pack = (t: Record<string, string>) => () => Promise.resolve({ default: t });
  const game = (lang: string) => {
    const followers: Array<() => Promise<void>> = [];
    return { lang: lang as never, follow: (f: () => Promise<void>) => void followers.push(f), followers };
  };

  it('has a pack for each language, and each is all systems\' words in it', async () => {
    expect(Object.keys(PACKS).sort()).toEqual([...LANGS].sort());
    for (const lang of LANGS) {
      const want = [...bySystem.values()].flatMap((t) => Object.entries(t.get(lang) ?? {}));
      expect([lang, Object.entries((await PACKS[lang]()).default).sort()]).toEqual([lang, want.sort()]);
    }
  });

  it('fills in what a string leaves open, and shows a key nobody knows', async () => {
    const l = new MetaLang(game('en'), { en: pack({ 'a.b': '{n} of {m}' }) });
    expect(l.t('a.b')).toBe('a.b');
    await l.load();
    expect(l.t('a.b', { n: 0, m: 'ten' })).toBe('0 of ten');
    expect(l.t('a.b', { n: 1 })).toBe('1 of {m}');
    expect(l.t('a.c')).toBe('a.c');
  });

  it('follows the game to another language once, and tells who watches', async () => {
    const g = game('en');
    const l = new MetaLang(g, { en: pack({ k: 'one' }), de: pack({ k: 'eins' }) });
    let told = 0;
    const end = l.watch(() => told++);
    await l.load();
    await l.load();
    expect([g.followers.length, told]).toEqual([1, 1]);
    g.lang = 'de' as never;
    await g.followers[0]!();
    expect([l.t('k'), told]).toEqual(['eins', 2]);
    end();
    g.lang = 'en' as never;
    await g.followers[0]!();
    expect([l.t('k'), told]).toEqual(['one', 2]);
  });

  it('tells the rest when one that watches throws, and does not keep the settings from going on', async () => {
    const g = game('en');
    const l = new MetaLang(g, { en: pack({ k: 'one' }), de: pack({ k: 'eins' }) });
    await l.load();
    let told = 0;
    l.watch(() => {
      throw new Error('a panel that will not draw');
    });
    l.watch(() => told++);
    const said = faultReport.count('lang');
    g.lang = 'de' as never;
    await g.followers[0]!();
    expect([l.t('k'), told, faultReport.count('lang') - said]).toEqual(['eins', 1, 1]);
  });

  it('falls back to English when a chunk never comes, and to the keys when that does not either', async () => {
    const lost = () => Promise.reject(new Error('offline'));
    const l = new MetaLang(game('ko'), { ko: lost, en: pack({ k: 'one' }) });
    await l.load();
    expect(l.t('k')).toBe('one');
    const none = new MetaLang(game('ko'), { ko: lost, en: lost });
    await none.load();
    expect(none.t('k')).toBe('k');
  });

  it('drops a language that arrives after the player picked another', async () => {
    const g = game('de');
    let come = (_: { default: Record<string, string> }): void => undefined;
    const l = new MetaLang(g, { de: () => new Promise((r) => (come = r)), en: pack({ k: 'one' }) });
    const slow = l.load();
    g.lang = 'en' as never;
    await l.load();
    come({ default: { k: 'eins' } });
    await slow;
    expect(l.t('k')).toBe('one');
  });
});
