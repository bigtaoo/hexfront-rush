import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { menuHidden } from './campaignUi';
import { freshSave } from './save';
import { trayPlace } from './tray';

// The difficulty used to stand on the lobby as a permanent row of white segments: a setting, drawn
// louder than the button that starts a match (D78). It is a tray now -- #quickPop, opened by the
// quick match plank, closed again by dom.ts show() every time the lobby comes up, and since ui-fix A
// it pops up beside that plank (tray.ts) instead of opening as a row at the column's foot. Three
// things have to stay true for that tray to work, and each has been got wrong once:
//   * it ships closed, or the lobby comes up with the setting hanging open among the planks;
//   * the first-play rule never names its contents, or a new player opens an empty tray;
//   * the words inside it are still the ones the fit measures (dom.ts FITTED, '.seg button').

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const html = (): string => readFileSync(`${ROOT}index.html`, 'utf8');

/** The tray, whole, as it ships in index.html. */
const tray = (): string => /<div class="pop[^"]*" id="quickPop">[\s\S]*?<\/div>\s*<\/div>/.exec(html())?.[0] ?? '';

describe('the quick match’s difficulty tray', () => {
  it('ships closed', () => {
    expect(/<div class="pop hidden" id="quickPop">/.test(html())).toBe(true);
  });

  it('holds the difficulty, and holds it inside the lobby’s own column', () => {
    expect(tray()).toContain('id="diffBtn"');
    // the planks and the tray are one column (its positioned box): the tray scrolls with them
    const main = /<div class="menuMain">[\s\S]*?id="quickPop"/.exec(html());
    expect(main, 'the tray lives in .menuMain').not.toBeNull();
  });

  it('is the lobby’s only difficulty row', () => {
    const menu = /<div id="menu"[\s\S]*?\n<\/div>/.exec(html())?.[0] ?? html();
    expect([...menu.matchAll(/id="diffBtn"/g)]).toHaveLength(1);
  });

  it('is never emptied by the first-play rule', () => {
    // menuHidden hides the lobby's extras until the tutorial is done; the tray's contents are the
    // tray's business, so naming diffBtn there would leave a new player an empty tray to open
    for (const save of [freshSave(), { ...freshSave(), tutorialDone: true }]) {
      for (const onlineOk of [false, true]) {
        expect(Object.keys(menuHidden(save, onlineOk))).not.toContain('diffBtn');
      }
    }
  });
});

describe('where the tray pops up (tray.ts)', () => {
  const btn = (left: number, top: number, w = 300, h = 60) => ({ left, top, right: left + w, bottom: top + h });

  it('opens under the quick button, centred on it, its notch on the button', () => {
    const p = trayPlace(btn(45, 300), 280, 70, 390, 844);
    expect(p.side).toBe('below');
    expect(p.y).toBe(372); // the button's foot and the gap the notch sits in
    expect(p.x).toBe(55); // (45 + 345) / 2 - 140
    expect(p.caret).toBe(140);
  });

  it('opens over the button where the screen has no room under it', () => {
    const p = trayPlace(btn(45, 560), 280, 70, 390, 640);
    expect(p.side).toBe('above');
    expect(p.y + 70).toBeLessThan(560);
  });

  it('stays below when there is room neither way (the menu scrolls)', () => {
    expect(trayPlace(btn(10, 40, 300, 560), 280, 70, 390, 640).side).toBe('below');
  });

  it('is held on the screen, its notch still pointing at the button', () => {
    const p = trayPlace(btn(250, 100, 120), 300, 70, 390, 844);
    expect(p.x + 300).toBeLessThanOrEqual(390 - 8);
    expect(p.x + p.caret).toBeCloseTo(310, 0); // the button's middle
    const q = trayPlace(btn(-100, 100, 120), 300, 70, 390, 844);
    expect(q.x).toBe(8);
    expect(q.caret).toBe(20); // never into the tray's rounded end
  });
});
