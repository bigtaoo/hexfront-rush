import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { gearId, GOODS, KEEPSAKES, REWARD_KINDS } from '../core/reward';
import { ICONS, ICON_SIZE, iconNames, iconSpec } from './iconList';
import { icon, iconLetter, iconUrl, MetaIcon, rewardIcon } from './MetaIcon';
import { fakeDom, node } from './test/fakeDom';
import { clockText, rewardName, rewardRarity, short } from './words';

beforeAll(() => void fakeDom());
afterAll(() => void vi.unstubAllGlobals());

describe('the icon list', () => {
  it('describes each picture and gives it a size', () => {
    // the words are for whoever draws them, so they stay with the art's tools
    const desc = JSON.parse(readFileSync(new URL('../../../../tools/art3d/icondesc.json', import.meta.url), 'utf8')) as Record<string, string>;
    expect(Object.keys(desc)).toEqual(Object.keys(ICONS));
    for (const d of Object.values(desc)) expect(d.length).toBeGreaterThan(5);
    const names = iconNames();
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      const spec = iconSpec(name);
      expect([name, !!spec && spec.use in ICON_SIZE]).toEqual([name, true]);
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it('stands in with pictures the game does have', () => {
    const root = fileURLToPath(new URL('../../../../public/', import.meta.url));
    const gone = iconNames().map((n) => iconSpec(n)?.stand).filter((s) => s && !existsSync(root + s));
    expect(gone).toEqual([]);
  });

  it('has one for every kind of reward', () => {
    // the rule without the list says what the list says (rewardIcon.ts)
    for (const k of REWARD_KINDS) expect(rewardIcon({ k })).toBe(iconSpec(`rw_${k}`) ? `rw_${k}` : 'card_any');
    for (const k of [...GOODS, ...KEEPSAKES]) expect([k, iconSpec(rewardIcon({ k } as never)) !== undefined]).toEqual([k, true]);
    expect(rewardIcon({ k: 'card', id: 4 })).toBe('rw_card_4');
    expect(rewardIcon({ k: 'card' })).toBe('card_any');
    expect(rewardIcon({ k: 'gear', id: gearId(4, 3) })).toBe('rw_gear_4');
  });
});

describe('MetaIcon', () => {
  it('puts a wooden letter where there is no picture, whatever it is asked for', () => {
    expect([iconLetter('nav_shop'), iconLetter('rw_card_12'), iconLetter('arena')]).toEqual(['S', 'C12', 'A']);
    const e = node(icon('no_such_thing' as never, 'l'));
    expect([e.className, e.textContent]).toEqual(['m-ico m-ico-l hole', 'S']);
  });

  it('falls back to the letter when the picture does not load, unless it has changed meanwhile', () => {
    const i = new MetaIcon('nav_battle');
    const img = node(i.el).querySelector('img')!;
    expect(img.src).toBe(iconUrl('nav_battle'));
    img.fire({ type: 'error' });
    expect(node(i.el).textContent).toBe('B');
    i.set('nav_city');
    const later = node(i.el).querySelector('img')!;
    i.set('nav_battle');
    later.fire({ type: 'error' });
    expect(node(i.el).classList.contains('hole')).toBe(false);
  });
});

describe('numbers, times and names', () => {
  it('writes a count in at most five signs and never rounds it up', () => {
    const said = [0, 999, 9999, 10_000, 12_399, 99_999, 100_900, 999_999, 1_250_000, 2e9, -12_399].map(short);
    expect(said).toEqual(['0', '999', '9999', '10K', '12.3K', '99.9K', '100K', '999K', '1.2M', '2B', '-12.3K']);
  });

  it('writes the time left so that 0:00 is over and not before', () => {
    expect([0, 1, 999, 1000, 61_000, 3_600_000, 14_709_000].map(clockText)).toEqual(['0:00', '0:01', '0:01', '0:01', '1:01', '1:00:00', '4:05:09']);
    expect(clockText(-5)).toBe('0:00');
  });

  it('calls a troop card by its troop and gives it the troop\'s quality', () => {
    expect(rewardRarity({ k: 'card', id: 0 })).toBe(UNITS[UNIT_KEYS[0]!].rarity);
    expect(rewardRarity({ k: 'crowns' })).toBeNull();
    expect([0, 1, 2, 3].map((q) => rewardRarity({ k: 'gear', id: gearId(5, q) }))).toEqual([0, 1, 2, 3]);
    expect(rewardName({ k: 'card', id: 0 })).not.toContain('ui.');
    expect(rewardName({ k: 'crowns' })).toBe('ui.good.crowns'); // the words are not loaded here
  });
});
