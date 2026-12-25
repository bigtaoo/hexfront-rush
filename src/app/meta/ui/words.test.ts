// Numbers and lists the way the player's language writes them.

import { afterEach, describe, expect, it } from 'vitest';
import { i18n, type Lang } from '../../../shared/i18n';
import { decimal, dotted, listed, sentences, short } from './words';

const at = <T>(lang: Lang, says: () => T): T => {
  i18n.lang = lang;
  return says();
};
afterEach(() => void (i18n.lang = 'en'));

describe('words', () => {
  it('writes a tenth with the point or comma of the language, and nothing behind a whole number', () => {
    const both = () => [decimal(12.4), decimal(3), decimal(1234.5)];
    expect(at('en', both)).toEqual(['12.4', '3', '1234.5']);
    expect(at('de', both)).toEqual(['12,4', '3', '1234,5']);
    expect(at('zh', both)).toEqual(['12.4', '3', '1234.5']);
  });

  it('cuts a long count and never rounds it up', () => {
    const all = () => [9999, 12499, 123999, 4560000, -12499].map(short);
    expect(at('en', all)).toEqual(['9999', '12.4K', '123K', '4.5M', '-12.4K']);
    expect(at('ru', all)).toEqual(['9999', '12,4K', '123K', '4,5M', '-12,4K']);
  });

  it('puts names and sentences together with no space where the language has none', () => {
    const both = () => [listed(['A', 'B']), sentences('A.', 'B.')];
    expect(at('en', both)).toEqual(['A, B', 'A. B.']);
    expect(at('ja', both)).toEqual(['A、B', 'A.B.']);
  });

  it('keeps the dot between two facts off the start of a line', () => expect(dotted(['A', 'B'])).toBe('A\u00a0· B'));
});
