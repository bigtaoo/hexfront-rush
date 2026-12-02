import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import en from './lang/en';
import { lookHowKey, markHowto, playgamaBuild, touchDevice } from './host';

const media = (matches: boolean) => () => ({ matches });

describe('playgamaBuild', () => {
  it('is the page with the Bridge SDK: its global or its <script>', () => {
    expect(playgamaBuild({ bridge: {} })).toBe(true);
    const doc = { querySelector: (q: string) => (q.includes('bridge.playgama.com') ? ({} as Element) : null) };
    expect(playgamaBuild({ document: doc })).toBe(true);
  });

  it('is not the web build, and a page that throws is taken for the web', () => {
    expect(playgamaBuild({})).toBe(false);
    expect(playgamaBuild({ document: { querySelector: () => null } })).toBe(false);
    const fail = (): never => {
      throw new Error('no');
    };
    expect(playgamaBuild({ document: { querySelector: fail } })).toBe(false);
    expect(playgamaBuild()).toBe(false); // the test run is no Playgama page
  });
});

describe('touchDevice', () => {
  it("follows the Bridge's device.type, not the screen (rule 1.5.4)", () => {
    for (const type of ['mobile', 'tablet']) expect(touchDevice({ bridge: { device: { type } }, matchMedia: media(false) })).toBe(true);
    for (const type of ['desktop', 'tv']) expect(touchDevice({ bridge: { device: { type } }, matchMedia: media(true) })).toBe(false);
  });

  it('asks the pointer where the Bridge says nothing', () => {
    expect(touchDevice({ matchMedia: media(true) })).toBe(true);
    expect(touchDevice({ matchMedia: media(false) })).toBe(false);
    expect(touchDevice({ bridge: { device: { type: 'other' } }, matchMedia: media(true) })).toBe(true);
    expect(touchDevice({})).toBe(false);
  });
});

describe('the how-to names the device controls (rule 1.4.7)', () => {
  it('picks the touch line on a touch device and back again', () => {
    let attr = 'how3';
    const span = { setAttribute: (_: string, v: string) => void (attr = v) } as unknown as Element;
    const doc = { querySelector: () => span };
    markHowto(true, doc);
    expect(attr).toBe('how3Touch');
    markHowto(false, doc);
    expect(attr).toBe('how3');
    expect(lookHowKey(true)).toBe('how3Touch');
  });

  it('says nothing of keys, the wheel or the mouse on a touch device', () => {
    expect(en.how3Touch).toBeTruthy();
    expect(en.how3Touch).not.toMatch(/space|key|arrow keys|scroll|wheel|mouse|click|press/i);
    expect(en.how3).toMatch(/arrow keys/);
  });

  it('has the touch line in every language, shorter than the desktop one (it drops the keys)', () => {
    const dir = fileURLToPath(new URL('./lang/', import.meta.url));
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const s = readFileSync(dir + f, 'utf8');
      const line = (k: string) => s.split('\n').find((l) => l.startsWith(`  ${k}:`)) ?? '';
      expect(line('how3Touch'), f).not.toBe('');
      expect(line('how3Touch').length, f).toBeLessThan(line('how3').length);
      // right after how3, where its group is
      const lines = s.split('\n');
      expect(lines[lines.findIndex((l) => l.startsWith('  how3:')) + 1], f).toMatch(/^ {2}how3Touch:/);
    }
  });
});
