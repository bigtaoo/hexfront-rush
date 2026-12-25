// The kit's words in the places the kit gives them, on the narrowest phone, in thirteen languages
// (fitButtons.test.ts and buttonFit.test.ts are the menu's). A width here is a guess by the letter, as it
// is there; showcase/measure.mjs has the browser's own. What this guards is the pair of mistakes a
// later change to the words or the frame would make: a word no fit looks at, and one that no longer
// goes into its box at the smallest size the fit may choose.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { fitFont } from '../../dom';
import { LANGS } from '../../../shared/i18n';
import { ConfirmBox } from './ConfirmBox';
import { FlipCard } from './FlipCard';
import en from './lang/en';
import { MetaButton } from './MetaButton';
import { ONE_LINE } from './MetaFit';
import { PACKS } from './MetaLang';
import { PageBar } from './PageBar';
import { PanelFrame } from './PanelFrame';
import type { PanelCtx } from './panel';
import { PAGES } from './panelList';
import { SideRail } from './SideRail';
import { TabBar } from './TabBar';
import { fakeDom, node } from './test/fakeDom';

beforeAll(() => void fakeDom());
afterAll(() => void vi.unstubAllGlobals());

/** A letter's width in ems, narrow, plain and wide ones: averages over the kit's own words, measured in
 *  Chrome in Lilita One and in the system's bold (the languages Lilita One has no letters for). A word
 *  comes out within a tenth of its real width. */
const LETTERS = { lilita: [0.324, 0.547, 0.836], system: [0.364, 0.588, 0.828] } as const;
const NARROW = /[iıljtfrI1.,:!' ]/, WIDE = /[mwMWЖШЩЮжшщюмМфыЫ]/;
const ems = (word: string, lang: string): number => {
  if (['zh', 'ja', 'ko'].includes(lang)) return [...word].length * 1.03;
  const [n, m, w] = LETTERS[['ru', 'tr', 'pl'].includes(lang) ? 'system' : 'lilita'];
  return [...word].reduce((sum, c) => sum + (NARROW.test(c) ? n : WIDE.test(c) ? w : m), 0);
};

/** The kit's boxes at 360 px (shell.css, parts.css), inside their padding; --fs-* are at their floors there. */
const BOXES = [
  { what: 'the page bar', keys: PAGES.map((p) => `ui.page.${p}`), room: (360 - 8 - 4 * 2) / 5.15 - 8, fs: 11 },
  { what: 'the page bar down the side', keys: PAGES.map((p) => `ui.page.${p}`), room: 84 - 3 - 8 - 8, fs: 11 },
  { what: 'one of two buttons in a dialog', keys: ['ui.ok', 'ui.cancel', 'ui.go', 'ui.buy', 'ui.claim', 'ui.upgrade'], room: (360 - 24 - 8 - 24 - 10) / 2 - 20 - 6, fs: 16 },
  { what: 'a button alone in the foot', keys: ['ui.claimAll', 'ui.flipAll', 'ui.ad', 'ui.more'], room: 320 - 26 - 26, fs: 16 },
  { what: 'a small button at the end of a row', keys: ['ui.claim', 'ui.go', 'ui.buy', 'ui.free'], room: (360 - 24 - 24) * 0.44 - 30, fs: 14 },
];

describe('the kit\'s own words', () => {
  it.each([...LANGS])('go into their boxes in %s', async (lang) => {
    const words = (await PACKS[lang]()).default;
    for (const { what, keys, room, fs } of BOXES) {
      for (const key of keys) {
        const wide = (f: number): number => ems(words[key]!, lang) * f;
        const got = fitFont(fs, (f) => wide(f) <= room);
        expect(wide(got) <= room, `${what}: "${words[key]}" is ${wide(got).toFixed(0)} px at ${got} px, room ${room.toFixed(0)}`).toBe(true);
      }
    }
  });
});

/** A card face up, the ten of a recruit and the three of a result (parts.css --card): its width less edge
 *  and padding. A name breaks between its words only, so the longest word is what has to go in. */
const CARDS = [
  { what: 'a recruit', room: 88.2 - 6 - 4, fs: 11, goods: ['ui.good.card'] },
  { what: 'a result', room: 97.2 - 6 - 4, fs: 12, goods: Object.keys(en).filter((k) => k.startsWith('ui.good.')) },
];

describe('a card\'s name', () => {
  /** The guess runs long for some: "Feldzugsmedaille" is 81 px in Chrome and 88 here. */
  const GRACE = 1.05;
  it.each([...LANGS])('goes on the card in %s', async (lang) => {
    const words = (await PACKS[lang]()).default;
    const game = (await import(`../../../shared/lang/${lang}.ts`) as { default: Record<string, string> }).default;
    for (const { what, room, fs, goods } of CARDS) {
      const names = [...goods.map((k) => words[k]!), ...UNIT_KEYS.map((k) => game[`u_${k}`]!)];
      for (const word of names.flatMap((n) => n.split(' '))) {
        const got = fitFont(fs, (f) => ems(word, lang) * f <= room * GRACE);
        expect(ems(word, lang) * got <= room * GRACE, `${what}: "${word}" at ${got} px, room ${room}`).toBe(true);
      }
    }
  });
});

describe('every place for a word is looked at by a fit', () => {
  /** What holds the words itself, an icon's stand-in letter aside. */
  const holders = (e: ReturnType<typeof node>, word: string) => [e, ...e.querySelectorAll('*')].filter((x) => x.childNodes.some((c) => c.textContent === word && !('querySelector' in c)));
  const fitted = '.btn, .btn *, .tabs .tab, .tabs .tab *, ' + ONE_LINE;
  const places: Array<[string, () => { el: unknown }]> = [
    ['MetaButton', () => new MetaButton({ label: 'WORD', onTap: () => undefined })],
    ['a small MetaButton', () => new MetaButton({ label: 'WORD', size: 's', icon: 'nav_shop', onTap: () => undefined })],
    ['TabBar', () => new TabBar([{ id: 'a', label: 'WORD' }], 'a', () => undefined)],
    ['SideRail', () => new SideRail('left', [{ key: 'a', icon: 'nav_shop', label: 'WORD' }], () => undefined)],
  ];

  it.each(places)('%s', (_, make) => {
    const found = holders(node(make().el), 'WORD');
    expect(found.length).toBe(1);
    expect(found.every((e) => e.matches(fitted))).toBe(true);
  });

  it('a card, once it is turned', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
    const card = new FlipCard(() => undefined);
    await Promise.all([card.turn({ icon: 'rw_gems', name: 'WORD', sub: 'LINE' }), vi.runAllTimersAsync()]);
    vi.useRealTimers();
    for (const word of ['WORD', 'LINE']) expect(holders(node(card.el), word).map((e) => e.matches(fitted))).toEqual([true]);
  });

  it('the pages\' names', () => {
    const bar = node(new PageBar(() => undefined).el);
    for (const p of PAGES) expect(holders(bar, `ui.page.${p}`).map((e) => e.matches(ONE_LINE))).toEqual([true]);
  });

  it('a panel\'s title, and the buttons a question ends in', () => {
    const f = new PanelFrame('dialog', () => undefined);
    f.title('WORD');
    expect(holders(node(f.el), 'WORD').map((e) => e.matches(ONE_LINE))).toEqual([true]);
    new ConfirmBox({ title: 'a', text: 'b' }, () => undefined).build({ body: f.body, foot: f.foot, head: f.head, close: () => undefined } as unknown as PanelCtx);
    const buttons = node(f.foot).querySelectorAll('button');
    expect(buttons.map((b) => b.matches('.btn'))).toEqual([true, true]);
  });
});
