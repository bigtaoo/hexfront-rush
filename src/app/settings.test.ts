import { describe, expect, it } from 'vitest';
import { LANGS } from '../shared/i18n';
import { LANG_NAMES, langFor, pickerValue } from './settings';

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

  it('shows the language in use when ?lang= put another one in than the save asks for', () => {
    // the save says auto, the platform is Russian, the page was opened with ?lang=de
    expect(pickerValue('', 'ru-RU', 'de')).toBe('de');
    expect(pickerValue('fr', 'ru-RU', 'de')).toBe('de');
    // without it the save's own pick, auto included
    expect(pickerValue('', 'ru-RU', 'ru')).toBe('');
    expect(pickerValue('fr', 'ru-RU', 'fr')).toBe('fr');
    // a platform language the game lacks is English, still auto
    expect(pickerValue('', 'nl-NL', 'en')).toBe('');
  });
});
