import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import en from '../shared/lang/en';
import { lookHowKey, markHowto, playgamaBuild, touchDevice } from './host';

const media = (matches: boolean) => () => ({ matches });

describe('playgamaBuild', () => {
  it('is the page with the Bridge SDK: its global or its <script>', () => {
    expect(playgamaBuild({ bridge: {} })).toBe(true);
    const doc = { querySelector: (q: string) => (q.includes('bridge.playgama.com') ? ({} as Element) : null) };
    expect(playgamaBuild({ document: doc })).toBe(true);
  });

  it('is not the web build, and a page that throws is taken for the web', () => {
    expect(playgamaBuild({})).toBe(false);
    expect(playgamaBuild({ document: { querySelector: () => null } })).toBe(false);
    const fail = (): never => {
      throw new Error('no');
    };
    expect(playgamaBuild({ document: { querySelector: fail } })).toBe(false);
    expect(playgamaBuild()).toBe(false); // the test run is no Playgama page
  });
});

describe('touchDevice', () => {
  it("follows the Bridge's device.type, not the screen (rule 1.5.4)", () => {
    for (const type of ['mobile', 'tablet']) expect(touchDevice({ bridge: { device: { type } }, matchMedia: media(false) })).toBe(true);
    for (const type of ['desktop', 'tv']) expect(touchDevice({ bridge: { device: { type } }, matchMedia: media(true) })).toBe(false);
  });

  it('asks the pointer where the Bridge says nothing', () => {
    expect(touchDevice({ matchMedia: media(true) })).toBe(true);
    expect(touchDevice({ matchMedia: media(false) })).toBe(false);
    expect(touchDevice({ bridge: { device: { type: 'other' } }, matchMedia: media(true) })).toBe(true);
    expect(touchDevice({})).toBe(false);
  });
});

describe('the how-to names the device controls (rule 1.4.7)', () => {
  it('picks the touch line on a touch device and back again', () => {
    let attr = 'how3';
    const span = { setAttribute: (_: string, v: string) => void (attr = v) } as unknown as Element;
    const doc = { querySelector: () => span };
    markHowto(true, doc);
    expect(attr).toBe('how3Touch');
    markHowto(false, doc);
    expect(attr).toBe('how3');
    expect(lookHowKey(true)).toBe('how3Touch');
  });

  it('says nothing of keys, the wheel or the mouse on a touch device', () => {
    expect(en.how3Touch).toBeTruthy();
    expect(en.how3Touch).not.toMatch(/space|key|arrow keys|scroll|wheel|mouse|click|press/i);
    expect(en.how3).toMatch(/arrow keys/);
  });

  it('has the touch line in every language, right after how3, naming no key, wheel or mouse', () => {
    // each language's words for Space, the wheel / scrolling and the keys, as its how3 uses them
    const KEYS: Record<string, RegExp> = {
      de: /leertaste|scroll|taste|maus/i,
      en: /space|scroll|wheel|key|mouse|click|press/i,
      es: /espacio|rueda|teclado|ratón/i,
      fr: /espace|molette|clavier|souris/i,
      id: /spasi|gulir|tombol|mouse/i,
      it: /spazio|rotellina|tasti|mouse/i,
      ja: /スペース|スクロール|キー|マウス/,
      ko: /space|스페이스|스크롤|방향키|마우스/i,
      pl: /spacj|przewij|strzałek|klawisz|mysz/i,
      pt: /espaço|\brole\b|teclado|mouse/i,
      ru: /пробел|колес|клавиш|мыш/i,
      tr: /boşluk|kaydır|tuş|fare/i,
      zh: /空格|滚轮|方向键|键盘|鼠标/,
    };
    const dir = fileURLToPath(new URL('../shared/lang/', import.meta.url));
    const files = readdirSync(dir).filter((n) => n.endsWith('.ts'));
    expect(files.map((f) => f.slice(0, -3)).sort()).toEqual(Object.keys(KEYS).sort());
    for (const f of files) {
      const lines = readFileSync(dir + f, 'utf8').split('\n');
      const at = lines.findIndex((l) => l.startsWith('  how3:'));
      const touch = lines[at + 1] ?? '';
      // right after how3, where its group is
      expect(touch, f).toMatch(/^ {2}how3Touch: /);
      const keys = KEYS[f.slice(0, -3)];
      expect(lines[at], f).toMatch(keys); // the list does catch the desktop line
      expect(touch, f).not.toMatch(keys);
    }
  });
});
