// The meta systems' words, read for what a script can tell of them: a line nobody translated, a letter
// of another language, a language's own spacing and quotes, whom it says "you" to, and the words the
// game had already chosen. Keys and {placeholders} are metaLang.test.ts's.

import { describe, expect, it } from 'vitest';
import { LANGS } from '../../../shared/i18n';
import { PACKS } from './MetaLang';

type Words = Record<string, string>;
const GAME = import.meta.glob<{ default: Words }>('../../../shared/lang/*.ts', { eager: true });
const game = (lang: string): Words => Object.entries(GAME).find(([p]) => p.endsWith(`/${lang}.ts`))![1].default;
const meta = async (lang: (typeof LANGS)[number]): Promise<Words> => (await PACKS[lang]()).default;
const bare = (s: string): string => s.replace(/\{\w+\}/g, '');
/** The lines of a language a pattern finds, as "key: words", so a failure says which. */
const hits = (words: Words, re: RegExp): string[] => Object.entries(words).filter(([, v]) => re.test(bare(v))).map(([k, v]) => `${k}: ${v}`);

/** Words that are the same in English and rightly so, whatever the language. */
const SAME = /^(OK|Bronze|Gold|Platinum|Elite|Arena|Bonus|Support|Ring|Nest|Details|Gladiator|Skins?|Glacier|points|grade|Collection|Talents|Pages|XP|Lv\.)$/;
/** English that is the same as in the game's own table and is another thing there, or has less room here:
 *  the tier and the coin, the page and the soldier, the count in a match and the kinds of troop. */
const APART = ['arena.gold', 'arena.board', 'commander.name', 'home.dailyWins', 'pass.tab.track', 'recruit.units', 'tasks.do.mine',
  'ui.cancel', 'ui.page.city', 'ui.page.units', 'ui.sys.city', 'ui.sys.recruit', 'ui.sys.rewards', 'ui.sys.units', 'ui.tapOn'];

describe.each([...LANGS])('the meta systems\' words in %s', (lang) => {
  it('are translated', async () => {
    const [en, words] = [await meta('en'), await meta(lang)];
    if (lang === 'en') return;
    const same = Object.keys(en).filter((k) => words[k] === en[k] && (bare(en[k]!).match(/[A-Za-z][A-Za-z.]+/g) ?? []).some((w) => !SAME.test(w)));
    expect(same.map((k) => `${k}: ${en[k]}`)).toEqual([]);
  });

  it('are in its own letters', async () => {
    const words = await meta(lang);
    const foreign: Partial<Record<string, RegExp>> = {
      zh: /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/, ja: /[\uac00-\ud7af\u0400-\u04ff]/, ko: /[\u3040-\u9fff\u0400-\u04ff]/, ru: /[\u3000-\ud7af]/,
    };
    expect(hits(words, foreign[lang] ?? /[\u0400-\u04ff\u3000-\ud7af\uff00-\uffef]/)).toEqual([]);
    if (foreign[lang]) expect(hits(words, /(?!UTC|OK|Lv)(?<![A-Za-z])[A-Za-z]+/)).toEqual([]);
  });

  it('are spaced and quoted its way', async () => {
    const words = await meta(lang);
    expect(Object.values(words).filter((v) => / {2}|[\u200b-\u200f\ufeff]/.test(v))).toEqual([]);
    // a plain space there lets a line break before the sign
    if (lang === 'fr') expect(Object.values(words).filter((v) => /(^|[^\u00a0\u202f])[:;!?»%]|«[^\u00a0]| %/.test(v))).toEqual([]);
    if (lang === 'de') expect(Object.values(words).filter((v) => /[^\u00a0]%/.test(v))).toEqual([]);
    if (lang === 'fr' || lang === 'it') expect(hits(words, /'/)).toEqual([]);
    if (lang === 'en' || lang === 'tr') expect(hits(words, /’/)).toEqual([]);
    if (lang === 'zh' || lang === 'ja') expect(Object.values(words).filter((v) => /[\u3040-\u9fff}][:!?,;]/.test(v))).toEqual([]);
    if (lang === 'tr') expect(Object.values(words).filter((v) => /[}\d]\s?%/.test(v))).toEqual([]);
  });

  it('speak to the player as the game does', async () => {
    const words = await meta(lang);
    if (lang === 'fr') expect(hits(words, /\b(vous|votre|vos)\b/i)).toEqual([]);
    if (lang === 'ru') expect(hits(words, /(?<!\p{L})(вы|вас|вам|вами|ваш\p{L}*)(?!\p{L})/iu)).toEqual([]);
    // the chatty -요: only asking (-세요, -까요, -나요) is the game's
    if (lang === 'ko') expect(hits(words, /(?<![세까나])요(?=[.!?]|$)/)).toEqual([]);
  });

  it('call a thing what the game calls it', async () => {
    const [en, words, was, enWas] = [await meta('en'), await meta(lang), game(lang), game('en')];
    const old = new Map<string, string[]>();
    for (const [k, v] of Object.entries(enWas)) old.set(v, [...(old.get(v) ?? []), was[k]!]);
    const plain = (s: string): string => s.replace(/’/g, '\'').replace(/\u00a0/g, ' ');
    const other = Object.keys(en).filter((k) => !APART.includes(k) && old.has(en[k]!) && !old.get(en[k]!)!.map(plain).includes(plain(words[k]!)));
    expect(other.map((k) => `${k}: ${words[k]}, the game says ${old.get(en[k]!)!.join(' / ')}`)).toEqual([]);
  });
});
