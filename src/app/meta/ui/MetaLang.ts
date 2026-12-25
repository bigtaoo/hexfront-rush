// The meta systems' words. The game's own strings are one table per language in src/shared/lang and are
// closed: nineteen systems adding to the same thirteen files at once would be nineteen merges of each.
// A system keeps its words in its own directory instead, one small file per language
// (src/app/meta/<system>/lang/<code>.ts), and langPack/<code>.ts gathers all of one language's into
// one chunk. No language is in the first load, English included: the menu has no meta word on it until
// the shell comes, and the shell waits for `load`.

import { faultReport } from '../../../shared/faultReport';
import { i18n, type I18n, type Lang } from '../../../shared/i18n';
import { lazy } from '../../../shared/lazy';
import { faultDetail } from '../../faultText';
import { merge, type MetaTable, type TableFiles } from './metaTable';

type Pack = () => Promise<{ default: MetaTable }>;

/** The pack's files put together here, not in the pack: thirteen chunks sharing one small function
 *  would fetch a chunk of its own for it. */
const whole = async (files: Promise<{ default: TableFiles }>): Promise<{ default: MetaTable }> => ({ default: merge((await files).default) });

/** One chunk per language, spelled out so the bundler sees thirteen imports and not a folder. */
export const PACKS: Readonly<Record<Lang, Pack>> = {
  en: () => whole(import('./langPack/en')),
  zh: () => whole(import('./langPack/zh')),
  ru: () => whole(import('./langPack/ru')),
  es: () => whole(import('./langPack/es')),
  pt: () => whole(import('./langPack/pt')),
  de: () => whole(import('./langPack/de')),
  fr: () => whole(import('./langPack/fr')),
  tr: () => whole(import('./langPack/tr')),
  ja: () => whole(import('./langPack/ja')),
  ko: () => whole(import('./langPack/ko')),
  it: () => whole(import('./langPack/it')),
  pl: () => whole(import('./langPack/pl')),
  id: () => whole(import('./langPack/id')),
};

/** The meta words in the game's language (one shared instance, `metaLang`). */
export class MetaLang {
  private table: MetaTable = {};
  /** The language of `table`; null before the first load. */
  private has: Lang | null = null;
  private following = false;
  private readonly watchers = new Set<() => void>();

  constructor(
    private readonly game: Pick<I18n, 'lang' | 'follow'> = i18n,
    private readonly packs: Readonly<Record<string, Pack>> = PACKS,
  ) {}

  /** Fetches the words of the game's language, and from then on again whenever the settings change it:
   *  the game's own `load` waits for this one, so both change in the same frame. A chunk that never
   *  comes leaves English; if that does not come either, the keys show and the panels still work. */
  async load(): Promise<void> {
    if (!this.following) {
      this.following = true;
      this.game.follow(() => this.load());
    }
    const lang = this.game.lang;
    if (this.has === lang) return;
    const table = (await this.fetch(lang)) ?? (lang === 'en' ? null : await this.fetch('en'));
    // picked again while this one was on its way: the later pick has its own load (i18n.ts)
    if (this.game.lang !== lang || !table) return;
    this.table = table;
    this.has = lang;
    for (const f of this.watchers) this.tell(f);
  }

  /** One that throws does not take the others with it, nor whoever waits for `load`: the settings
   *  still have the game's own words to put up (D708). */
  private tell(f: () => void): void {
    try {
      f();
    } catch (err) {
      faultReport.report('lang', faultDetail(err));
    }
  }

  /** Calls `f` after every change of the words; returns what ends it. */
  watch(f: () => void): () => void {
    this.watchers.add(f);
    return () => this.watchers.delete(f);
  }

  /** The words for `key`, its {placeholders} filled in. An unknown key shows itself. */
  t(key: string, vars?: Readonly<Record<string, string | number>>): string {
    const s = this.table[key] ?? key;
    return vars ? s.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : s;
  }

  private async fetch(lang: string): Promise<MetaTable | null> {
    try {
      return (await lazy(this.packs[lang]!, `metaLang ${lang}`)).default;
    } catch {
      return null;
    }
  }
}

export const metaLang = new MetaLang();
/** The meta strings' own T: `M('units.title')`. Not named T: i18nKeys.test.ts holds every T('...') in
 *  the source to the game's own tables. */
export const M = metaLang.t.bind(metaLang);
