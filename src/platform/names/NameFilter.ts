// Whether a name somebody gave themselves may be shown to others (D620; Playgama's checklist 4.1.12:
// swearing is filtered in every language the game has, and the player cannot turn that off). It reads
// a name the way a person does: capitals, accents, full-width and styled letters, digits and signs for
// letters ("sh1t"), letters of the other alphabet that look the same, dots between the letters and
// letters said twice change nothing. The words are in badWords.ts.

import { BAD_WORDS, FINE_WORDS } from './badWords';

/** What else a letter is written as. Digits only count in words of four letters and more: "A55" is a phone. */
const SIGNS: Readonly<Record<string, string>> = { a: '@', i: '!|', l: '|', s: '$', t: '+', а: '@' };
const DIGITS: Readonly<Record<string, string>> = {
  a: '4', b: '8', e: '3', g: '9', i: '1', l: '1', o: '0', s: '5', t: '7', z: '2', о: '0', з: '3', б: '6', ч: '4', е: '3', и: '1',
};
const DIGITS_FROM = 4;
/** Cyrillic letters that look like Latin ones, and the Latin ones in the same places. */
const CYRILLIC = 'авекмнорстухіј', LATIN = 'abekmhopctyxij';
/** What may stand between two letters: spaces, dots, emoji. Between two syllables or characters, digits too ("씨1발"). */
const GAP = '[^\\p{L}\\p{N}]*', WIDE_GAP = '[^\\p{L}]*';
const SYLLABLES = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Hangul}]/u;

export class NameFilter {
  /** Built at the first name: most visits read no board. */
  private made: { fine: RegExp; word: RegExp; anywhere: RegExp; across: RegExp } | null = null;

  /** The name, or an empty one where it says what it may not. Whoever shows it then writes the word for
   *  "player" in its place, as for somebody without a name. */
  clean(name: string): string {
    return this.bad(name) ? '' : name;
  }

  bad(name: string): boolean {
    const { fine, word, anywhere, across } = (this.made ??= NameFilter.make());
    // what cannot be seen is not between the letters
    const raw = name.replace(/\p{Cf}/gu, '').normalize('NFKC').replace(fine, ' ');
    const camel = raw.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
    for (const text of NameFilter.spellings(raw)) if (NameFilter.hits(across, text)) return true;
    const texts = new Set([...NameFilter.spellings(raw), ...NameFilter.spellings(camel)]);
    for (const text of texts) {
      for (const w of NameFilter.words(text)) if (NameFilter.hits(word, w) || NameFilter.hits(anywhere, w)) return true;
    }
    return false;
  }

  /** The ways one name can be read: with its marks and without, in either alphabet. */
  private static spellings(raw: string): string[] {
    const marked = NameFilter.kana(raw.toLowerCase().normalize('NFC')), plain = NameFilter.plain(marked), out = new Set([marked, plain]);
    for (const t of [marked, plain]) out.add(NameFilter.swap(t, CYRILLIC, LATIN)).add(NameFilter.swap(t, LATIN, CYRILLIC));
    return [...out];
  }

  /** The words in a text: between spaces, between any signs, a word with its signs taken out ("f.uck"),
   *  and letters standing alone one after another as the word they spell. */
  private static words(text: string): Set<string> {
    const split = text.split(/[^\p{L}\p{N}]+/u), out = new Set(split);
    for (const w of text.split(/[^\p{L}\p{N}@$!|+]+/u)) out.add(w);
    let run = '';
    for (const w of [...split, '']) {
      if (/^\p{L}$/u.test(w)) run += w;
      else {
        if (run.length > 2) out.add(run);
        run = '';
      }
    }
    out.delete('');
    return out;
  }

  /** A match with more digits than anything else is a number: "T175", not "t1t5". */
  private static hits(re: RegExp, text: string): boolean {
    for (const m of text.matchAll(re)) {
      const count = (what: RegExp) => m[1]!.match(what)?.length ?? 0, letters = count(/\p{L}/gu);
      if (letters && count(/\p{N}/gu) <= letters + count(/[@$!|+]/g)) return true;
    }
    return false;
  }

  /** Marks off the letters that take them in Latin and Cyrillic; those of kana are other sounds. */
  private static plain(text: string): string {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/ß/g, 'ss');
  }

  /** Katakana as hiragana. */
  private static kana(text: string): string {
    return text.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  }

  private static swap(text: string, from: string, to: string): string {
    return [...text].map((c) => to[from.indexOf(c)] ?? c).join('');
  }

  /** A word as an expression: each letter once or more often, in any of its disguises. */
  private static letters(word: string, gap = ''): string {
    const all = [...word], digits = all.length >= DIGITS_FROM;
    return all.map((c) => `[${c}${SIGNS[c] ?? ''}${digits ? DIGITS[c] ?? '' : ''}]+`).join(gap);
  }

  private static make(): NonNullable<NameFilter['made']> {
    const own: string[] = [], anywhere: string[] = [], across: string[] = [];
    for (const list of Object.values(BAD_WORDS)) {
      for (const entry of list.split(/\s+/)) {
        // written as `spellings` writes a name, so that kana and jamo meet their like
        const word = NameFilter.kana(entry.replace(/[~*]/g, '').normalize('NFKC').toLowerCase());
        if (entry.startsWith('~')) across.push(NameFilter.letters(word, SYLLABLES.test(word) ? WIDE_GAP : GAP));
        else if (entry.startsWith('*')) anywhere.push(NameFilter.letters(word));
        else own.push(NameFilter.letters(word) + (entry.endsWith('*') ? '\\p{L}*' : ''));
      }
    }
    return {
      fine: new RegExp(FINE_WORDS.split(' ').join('|'), 'giu'),
      // digits and signs before and after a word do not make it another
      word: new RegExp(`^[^\\p{L}]*?(${own.join('|')})[^\\p{L}]*$`, 'gu'),
      anywhere: new RegExp(`(${anywhere.join('|')})`, 'gu'),
      across: new RegExp(`(${across.join('|')})`, 'gu'),
    };
  }
}
