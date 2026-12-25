// The page's own ask for the first atlas page and the font (scripts/atlasPreload.mjs, D179): the
// script in <head> must pick the same picture as boot.ts will (quality.ts halfAtlas), or a phone
// fetches both, and the font only for a language that draws in it.

import { describe, expect, it } from 'vitest';
import { FONT, FONT_RULE, HALF_RULE, SAVE_KEY, SAVER, assetFile, firstPages, headScript } from '../../scripts/atlasPreload.mjs';
import { SAVE_KEY as SAVE_KEY_TS } from '../app/save';
import { I18n, LANGS } from '../shared/i18n';
import { langFor } from '../app/settings';
import { PAGES } from './atlasPages';
import { QUALITY_MODES, halfAtlas, isApple } from './quality';

interface Device {
  ua: string;
  touch: number;
  memory: number;
  dpr: number;
  w: number;
  h: number;
}
const run = (rule: string, d: Device, save: Record<string, unknown>, language = 'en-US', languages?: string[], search = ''): boolean => {
  const n = { userAgent: d.ua, maxTouchPoints: d.touch, deviceMemory: d.memory || undefined, language, languages };
  const w = { devicePixelRatio: d.dpr, screen: { width: d.w, height: d.h }, location: { search } };
  return new Function('n', 's', 'w', `return ${rule};`)(n, save, w) as boolean;
};
const boot = (d: Device, quality: number): boolean =>
  halfAtlas(d.memory, QUALITY_MODES[quality] ?? 'auto', isApple(d.ua, d.touch, 'web') ? { dpr: d.dpr, host: 'web', long: Math.max(d.w, d.h) } : null);

const UAS = [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
  'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
];

describe('the head script', () => {
  it('picks the same atlas picture as boot does, on every kind of device and setting', () => {
    let cases = 0;
    for (const ua of UAS)
      for (const touch of [0, 5])
        for (const memory of [0, 2, 4, 8])
          for (const dpr of [1, 2, 3])
            for (const [w, h] of [[375, 667], [414, 736], [390, 844], [1024, 1366], [1920, 1080]] as const)
              for (const quality of [0, 1, 2]) {
                const d = { ua, touch, memory, dpr, w, h };
                expect(run(HALF_RULE, d, { quality }), JSON.stringify({ ...d, quality })).toBe(boot(d, quality));
                cases++;
              }
    expect(cases).toBeGreaterThan(1000);
  });

  it('reads the save boot reads, and its saver setting', () => {
    expect(SAVE_KEY).toBe(SAVE_KEY_TS);
    expect(QUALITY_MODES[SAVER]).toBe('saver');
  });

  it('asks for the font only in a language that draws in it', () => {
    const i = new I18n();
    for (const lang of LANGS) {
      i.set(lang);
      const device = { ua: UAS[4]!, touch: 0, memory: 8, dpr: 1, w: 1920, h: 1080 };
      expect(run(FONT_RULE, device, { lang }), lang).toBe(!i.systemFont());
      expect(run(FONT_RULE, device, {}, `${lang}-XX`), `${lang}-XX`).toBe(!i.systemFont());
    }
  });

  it('takes the language boot takes: ?lang=, the saved one, the browser first', () => {
    const i = new I18n();
    const device = { ua: UAS[4]!, touch: 0, memory: 8, dpr: 1, w: 1920, h: 1080 };
    let cases = 0;
    for (const asked of ['', 'zh', 'DE'])
      for (const saved of ['', 'ja', 'fr'])
        for (const first of [undefined, 'ru-RU', 'en-GB'])
          for (const language of ['ko', 'es-ES']) {
            const languages = first ? [first, language] : undefined;
            // boot.ts: langFor(?lang= || save.lang, platform.languages()[0]), web.ts puts ?lang= first
            i.set(langFor(asked || saved, [...(asked ? [asked] : []), ...(languages ?? []), language][0]));
            const label = JSON.stringify({ asked, saved, first, language });
            expect(run(FONT_RULE, device, saved ? { lang: saved } : {}, language, languages, asked ? `?lang=${asked}` : ''), label).toBe(!i.systemFont());
            cases++;
          }
    expect(cases).toBe(54);
  });

  it('runs in a page and adds the links, without throwing on a broken save', () => {
    for (const stored of ['{"quality":2}', '{"quality":0}', '{broken', null]) {
      const links: Record<string, string>[] = [];
      const document = { createElement: () => ({}) as Record<string, string>, head: { appendChild: (e: Record<string, string>) => void links.push(e) } };
      const window = { devicePixelRatio: 1, screen: { width: 1920, height: 1080 } };
      const navigator = { userAgent: UAS[4], maxTouchPoints: 0, language: 'en' };
      const localStorage = { getItem: () => stored };
      new Function('document', 'navigator', 'window', 'localStorage', headScript(['/a/full.webp'], ['/a/half.webp']))(document, navigator, window, localStorage);
      expect(links.map((l) => `${l['as']} ${l['href']} ${l['crossOrigin']}`)).toEqual([
        `fetch /a/${stored === '{"quality":2}' ? 'half' : 'full'}.webp `,
        `font ${FONT} `,
      ]);
    }
  });

  it('is built from the pages the menu waits for, by their emitted files', () => {
    expect(firstPages('src/assets')).toEqual([...PAGES.keys()].filter((n) => PAGES[n]!.first));
    const bundle = {
      a: { type: 'asset', fileName: 'assets/atlas-0-half-Ab_9.webp', names: ['atlas-0-half.webp'] },
      b: { type: 'asset', fileName: 'assets/atlas-0-Cd-1.webp', names: ['atlas-0.webp'] },
      c: { type: 'chunk', fileName: 'assets/index.js' },
    };
    expect(assetFile(bundle, 'atlas-0.webp')).toBe('assets/atlas-0-Cd-1.webp');
    expect(assetFile(bundle, 'atlas-0-half.webp')).toBe('assets/atlas-0-half-Ab_9.webp');
    expect(assetFile(bundle, 'atlas-9.webp')).toBe(null);
  });
});
