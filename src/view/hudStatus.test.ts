import { describe, expect, it } from 'vitest';
import { Container, type Application, type Sprite, type Text } from 'pixi.js';
import { Engine } from '../sim/engine';
import { TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { BOTTOM_BTNS_RISE, BOTTOM_BTNS_W } from './btnRow';
import { hudIntro } from './hudIntro';
import { BTN_CLEAR, PLATE_RIM, statusCount, statusWords, type StatusPlate, type PlateBox, type Status } from './hudStatus';
import { HUD_MIN_PX } from './pen';
import { Renderer } from './renderer';

// The status line's plate: the stage's star drawn as the painted picture, not the font's glyph,
// and the plate standing clear of the round DOM buttons (50 px, 12 px off the bottom), which on a
// landscape phone reach above the bottom bar: it sat 2 px into the pause button at 568 x 320.

installCanvas();
hudIntro.seen = true;
const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
const CHESTS: Status = { text: '★ Chests 0/4 · par 3:30', count: 0 };

function plateOn(r: Renderer, w: number, h: number, st: Status | null): { box: PlateBox | null; plate: StatusPlate; bt: number } {
  app.screen.width = w;
  app.screen.height = h;
  const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
  r.setView(eng, TEAM_BLUE);
  r.status = st;
  for (let i = 0; i < 4; i++) {
    eng.step([]);
    r.draw(eng, 0.5, 1 / 30, { look: true });
  }
  const plate = (r as unknown as { hud: { plate: StatusPlate } }).hud.plate;
  return { box: plate.box, plate, bt: h - r.cam.hudBot };
}

describe('status line', () => {
  it('takes the star glyph off the words and wears the star for a chest line', () => {
    expect(statusWords({ text: '★ 宝箱 1/4 · 目标 3:30' })).toEqual({ words: '宝箱 1/4 · 目标 3:30', star: true });
    // the language files may drop the glyph: a line with a count still wears the star
    expect(statusWords({ text: 'Chests 1/4', count: 1 })).toEqual({ words: 'Chests 1/4', star: true });
    expect(statusWords({ text: '42 ms' })).toEqual({ words: '42 ms', star: false });
    expect(statusCount({ text: '★ Chests 2/4 · par 3:30' })).toBe(2);
    expect(statusCount({ text: '42 ms' })).toBe(null);
  });

  it('stands clear of the round buttons on every screen, and just above the bar where it can', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of [[568, 320], [844, 390], [390, 844], [1280, 720], [360, 640], [320, 180]] as const) {
      const { box, plate, bt } = plateOn(r, w, h, CHESTS);
      const where = `${w}x${h}`;
      expect(box, where).not.toBeNull();
      const b = box!;
      const btnTop = h - BOTTOM_BTNS_RISE;
      // over the buttons (the plate ends 8 px in from the right, they take the right 118)
      expect(b.x + b.w > w - BOTTOM_BTNS_W, where).toBe(true);
      expect(b.y + b.h, where).toBeLessThanOrEqual(Math.min(bt - 6, btnTop - BTN_CLEAR - PLATE_RIM) + 1e-6);
      // and not lifted further than it has to be
      expect(b.y + b.h, where).toBeCloseTo(Math.min(bt - 6, btnTop - BTN_CLEAR - PLATE_RIM), 6);
      expect(b.y, where).toBeGreaterThan(r.cam.hudTop);
      const t = (plate as unknown as { text: Text }).text;
      expect(t.text, where).not.toContain('★');
      expect(Number(t.style.fontSize) * t.scale.x, where).toBeGreaterThanOrEqual(HUD_MIN_PX - 1e-6);
    }
    r.destroy();
  });

  it('draws no star for a line without one, and nothing at all for no line', () => {
    const r = new Renderer(app as unknown as Application);
    const on = plateOn(r, 568, 320, { text: '42 ms' });
    expect((on.plate as unknown as { star: Sprite }).star.visible).toBe(false);
    expect(on.plate.root.visible).toBe(true);
    const off = plateOn(r, 568, 320, null);
    expect(off.box).toBeNull();
    expect(off.plate.root.visible).toBe(false);
    r.destroy();
  });

  it('makes room for the star inside the plate', () => {
    const r = new Renderer(app as unknown as Application);
    const plain = plateOn(r, 1280, 720, { text: 'Chests 0/4 · par 3:30' }).box!.w;
    const starred = plateOn(r, 1280, 720, CHESTS).box!.w;
    expect(starred).toBeGreaterThan(plain + 10);
    r.destroy();
  });
});
