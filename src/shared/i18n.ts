// UI strings (view side only: the sim never formats text). One table per language in lang/.
//
// Only English is bundled with the game: it is the fallback for any key a table lacks, and the
// other twelve tables are separate chunks the boot fetches for the one language the player gets
// (`i18n.load`, alongside the atlas and the font). Shipping all thirteen put about 40 KB gzipped of
// strings nobody reads into every first load. i18n.test.ts imports them all and holds them to the
// English table's keys and placeholders, so a lazy table is never a surprise.

import en from './lang/en';
import { lazy } from './lazy';

export type Table = Record<string, string>;

/** The twelve tables that are fetched; English is already here. */
const LOADERS: Readonly<Record<string, () => Promise<{ default: Table }>>> = {
  zh: () => import('./lang/zh'),
  ru: () => import('./lang/ru'),
  es: () => import('./lang/es'),
  pt: () => import('./lang/pt'),
  de: () => import('./lang/de'),
  fr: () => import('./lang/fr'),
  tr: () => import('./lang/tr'),
  ja: () => import('./lang/ja'),
  ko: () => import('./lang/ko'),
  it: () => import('./lang/it'),
  pl: () => import('./lang/pl'),
  id: () => import('./lang/id'),
};
export const LANGS = ['en', ...Object.keys(LOADERS)] as const;
export type Lang = (typeof LANGS)[number];

/** Lilita One (public/fonts) has no CJK, no Hangul, no Cyrillic and lacks Turkish's ş ğ İ and
 *  Polish's ą ć ę ł ń ś ź ż: those languages draw in the system font at a real heavy weight, rather
 *  than mixing two fonts in one word. */
const SYSTEM_FONT: readonly string[] = ['zh', 'ja', 'ko', 'ru', 'tr', 'pl'];

/** The language in use and its table (one shared instance, `i18n`). */
export class I18n {
  /** The language picked; its strings only change once `load` resolves. */
  lang: Lang = 'en';
  /** The table in use: English until `load` has the player's. */
  private table: Table = en;
  /** Tables kept elsewhere that change with this one (the meta systems': meta/ui/MetaLang.ts). */
  private readonly followers: Array<() => Promise<void>> = [];

  /** Loads another table after each `load` of this one, and holds `load` until it is in, so a screen
   *  drawn again after a language change has all its words in the new one. */
  follow(load: () => Promise<void>): void {
    this.followers.push(load);
  }

  /** Picks a table by an ISO 639-1 code; anything unknown falls back to English. */
  set(code: string): void {
    this.lang = (LANGS as readonly string[]).includes(code) ? (code as Lang) : 'en';
  }

  /** Fetches the chosen language's chunk. A chunk that never arrives leaves the game in English,
   *  which is a worse first screen than the player's own language but still a playable one. A
   *  language picked again before its chunk came (settings.ts) leaves the table to the later pick:
   *  a slow Japanese chunk landing after English was picked put Japanese words under an English page. */
  async load(): Promise<void> {
    await this.loadOwn();
    await Promise.all(this.followers.map((f) => f()));
  }

  private async loadOwn(): Promise<void> {
    const lang = this.lang;
    const load = LOADERS[lang];
    if (!load) {
      this.table = en;
      return;
    }
    let table: Table = en;
    try {
      table = (await lazy(load, `lang_${lang}`)).default;
    } catch {
      /* English, as at the start */
    }
    if (this.lang === lang) this.table = table;
  }

  systemFont(): boolean {
    return SYSTEM_FONT.includes(this.lang);
  }

  /** The string for key in the current language, with every {name} placeholder filled in. */
  t(key: string, vars?: Record<string, string | number>): string {
    const s = this.table[key] ?? en[key] ?? key;
    return vars ? s.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : s;
  }
}

export const i18n = new I18n();
export const T = i18n.t.bind(i18n);
export const setLang = i18n.set.bind(i18n);
export const loadLang = i18n.load.bind(i18n);
export const systemFont = i18n.systemFont.bind(i18n);
