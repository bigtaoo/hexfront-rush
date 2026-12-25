import { describe, expect, it } from 'vitest';
import { I18n } from './i18n';

// The settings apply a language at once (settings.ts): its chunk is fetched, then every panel's
// words swapped. Picked again before the first chunk came, the slower fetch used to land last and
// put its table in: Japanese words under a page that said (and drew its font for) English.

describe('a language picked again before its chunk came', () => {
  it('keeps the later pick when the earlier chunk lands after it', async () => {
    const i = new I18n();
    i.set('ja');
    const slow = i.load();
    i.set('en');
    await i.load();
    await slow;
    expect(i.lang).toBe('en');
    expect(i.t('victory')).toBe('Victory!');
  });

  it('keeps the later of two fetched languages, whichever chunk lands first', async () => {
    const i = new I18n();
    i.set('ja');
    const first = i.load();
    i.set('de');
    const second = i.load();
    await Promise.all([first, second]);
    expect(i.t('victory')).toBe('Sieg!');
  });

  it('still takes a single pick', async () => {
    const i = new I18n();
    i.set('ja');
    await i.load();
    expect(i.t('victory')).toBe('勝利！');
  });
});

describe('the placeholders of a string', () => {
  it('are all filled in, the second mention of a name as well as the first', () => {
    expect(new I18n().t('{n} of {n}, {who}', { n: 3, who: 'Ada' })).toBe('3 of 3, Ada');
  });

  it('take the value as it is written, dollar signs too', () => {
    expect(new I18n().t('{price}', { price: "$& $' 4.99" })).toBe("$& $' 4.99");
  });
});
