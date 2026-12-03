import { describe, expect, it } from 'vitest';
import { LANGS } from './i18n';
import { LANG_NAMES, langFor } from './settings';

describe('the language picker', () => {
  it('names every language the game ships, each in its own words', () => {
    expect(Object.keys(LANG_NAMES).sort()).toEqual([...LANGS].sort());
    expect(new Set(Object.values(LANG_NAMES)).size).toBe(LANGS.length);
  });

  it('takes the player’s pick over the platform’s language, and English when there is neither', () => {
    expect(langFor('de', 'ru-RU')).toBe('de');
    expect(langFor('', 'ru-RU')).toBe('ru');
    expect(langFor('', 'PT-br')).toBe('pt');
    expect(langFor('', '')).toBe('en');
  });
});
