import { describe, expect, it } from 'vitest';
import { Container, type Application } from 'pixi.js';
import { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { badgeR, BAR_RIM, beat, clockCue, clockText, COUNT_S, FLASH_S, glide, GOLD_RIM_S, goldRim, HOT_SECONDS, INTRO_IN, INTRO_OUT, INTRO_S, introAlpha, introVeil, LAST_S, lastFlash, PLAQUE_BEZEL, POP_S, popScale, QUEST_FLASH_S, questFlash, TAB_SHARE, timeClock, topLayout, TUG_MAX } from './hudFx';
import { Roll, ROLL_S } from './roll';
import { SPARK_CAP, Sparks } from './sparks';
import { Renderer } from './renderer';

// The top bar's layout and motion (D144), headless: where its parts sit on every screen the game is
// given, and that every effect runs on time, not on frames, so a pause holds it and a fast screen
// does not double it.

installCanvas();

/** The rail heights camera.ts hands out (48..68 upright, up to 84 lying down), and the squeezed one of a portal's 320x180
 *  preview panel (32.2) with a little to spare below it. */
const TOPS = [30, 32.2, 48, 51.8, 60.8, 64.8, 68, 84];
const WIDTHS = [240, 320, 390, 844, 1280, 1920, 2560];

describe('top bar layout', () => {
  it('keeps the badges, the plaque and the bar inside the rail and on screen', () => {
    for (const W of WIDTHS)
      for (const top of TOPS) {
        const L = topLayout(W, top), where = `${W}x${top}`;
        // the badges with their wooden ring
        expect(L.la - L.r - 3, where).toBeGreaterThanOrEqual(0);
        expect(L.ra + L.r + 3, where).toBeLessThanOrEqual(W);
        expect(L.by - L.r - 3, where).toBeGreaterThanOrEqual(0);
        // the plaque's frame below the screen's top, the bar's groove above the rail's lit edge
        expect(L.plaque.y - PLAQUE_BEZEL, where).toBeGreaterThanOrEqual(0);
        expect(L.bar.y + L.bar.h + BAR_RIM, where).toBeLessThanOrEqual(top - 4);
        // the plaque's frame stops above the bar's groove: two rows, never one on the other
        expect(L.plaque.y + L.plaque.h + PLAQUE_BEZEL, where).toBeLessThanOrEqual(L.bar.y - BAR_RIM);
        // the bar between the badges, centred, never a metre-long strip
        expect(L.bar.x, where).toBeGreaterThan(L.la + L.r);
        expect(L.bar.x + L.bar.w, where).toBeLessThan(L.ra - L.r);
        expect(L.bar.w, where).toBeLessThanOrEqual(TUG_MAX);
        expect(L.bar.x + L.bar.w / 2, where).toBeCloseTo(W / 2, 6);
      }
  });

  it('gives the countdown and the tile counts room to read on a phone', () => {
    // the phone upright and sideways (camera.ts: a 60.8 and a 48 px rail)
    for (const [W, top] of [[390, 60.8], [844, 48]] as const) {
      const L = topLayout(W, top);
      expect(L.plaque.h, `${W} plaque`).toBeGreaterThanOrEqual(18);
      expect(L.bar.h, `${W} bar`).toBeGreaterThanOrEqual(12);
    }
  });

  it('hangs the tab of a board lying down round its parts, in the middle of a wide screen (D187)', () => {
    for (const W of [568, 844, 1280, 1920, 2560])
      for (const top of [48, 64.8, 84]) {
        const L = topLayout(W, top, true), where = `${W}x${top}`;
        expect(L.bar.w, where).toBeLessThanOrEqual(W * TAB_SHARE + 1e-9);
        // the tab holds the badges with their rings, and leaves board showing either side
        expect(L.x0, where).toBeLessThan(L.la - L.r - 3);
        expect(L.x1, where).toBeGreaterThan(L.ra + L.r + 3);
        expect(L.x0, where).toBeGreaterThan(W * 0.1);
        expect(L.x1, where).toBeLessThan(W * 0.9);
        expect((L.x0 + L.x1) / 2, where).toBeCloseTo(W / 2, 6);
      }
  });

  it('keeps the badge inside a rail however slim', () => {
    for (const top of TOPS) expect(top * 0.45 - badgeR(top) - 3 - 2 - 1).toBeGreaterThanOrEqual(-0.5);
  });
});

describe('the match clock', () => {
  const S = TICK_RATE, L = 8 * 60 * S;
  it('counts the time left down from the limit to 0:00, which it reads only when time is up', () => {
    expect(timeClock(0, L).s).toBe(480);
    expect(clockText(timeClock(0, L).s)).toBe('8:00');
    expect(clockText(timeClock(1, L).s)).toBe('8:00');
    expect(clockText(timeClock(S, L).s)).toBe('7:59');
    expect(timeClock(L - 1, L).s).toBe(1);
    expect(timeClock(L, L).s).toBe(0);
    expect(timeClock(L + 99, L).left).toBe(0);
    expect(clockText(65)).toBe('1:05');
    // between two ticks (the renderer's alpha) it moves on smoothly
    expect(timeClock(S / 2, L).since).toBeCloseTo(0.5, 9);
  });

  it('beeps as the last minute begins and on each of the last five seconds, on the whole tick only', () => {
    const at = (left: number) => clockCue(left, S);
    expect(at(LAST_S * S)).toBeGreaterThan(0);
    expect(at(LAST_S * S + 1)).toBe(0);
    expect(at(LAST_S * S - 1)).toBe(0);
    for (let n = COUNT_S; n >= 1; n--) expect(at(n * S), `${n}`).toBeGreaterThan(0);
    expect(at((COUNT_S + 1) * S)).toBe(0);
    expect(at(S / 2)).toBe(0);
    // not on the bell (the result's sting is there), nor after it
    expect(at(0)).toBe(0);
    expect(at(-S)).toBe(0);
    // across a whole eight-minute match: one for the minute, five for the count
    let n = 0;
    for (let t = 0; t <= L; t++) if (clockCue(L - t, S) > 0) n++;
    expect(n).toBe(1 + COUNT_S);
  });

  it('strikes once at the start of each of the last ten seconds, and only then', () => {
    expect(beat(timeClock(L - (HOT_SECONDS + 1) * S, L))).toBe(0);
    for (let n = HOT_SECONDS; n >= 1; n--) {
      expect(beat(timeClock(L - n * S, L)), `${n}`).toBeCloseTo(1, 6);
      // gone well before the next one
      expect(beat(timeClock(L - n * S + S * 0.6, L)), `${n}`).toBeLessThan(0.01);
    }
    // not at 0:00
    expect(beat(timeClock(L, L))).toBe(0);
  });

  it('lights once as the last minute begins and is dark again inside FLASH_S', () => {
    const at = L - LAST_S * S;
    expect(lastFlash(timeClock(at - 1, L))).toBe(0);
    expect(lastFlash(timeClock(at, L))).toBe(1);
    expect(lastFlash(timeClock(at + FLASH_S * S * 0.5, L))).toBeCloseTo(0.25, 6);
    expect(lastFlash(timeClock(at + FLASH_S * S + 1, L))).toBe(0);
    // a match a minute long or less does not open with the flash
    expect(lastFlash(timeClock(0, LAST_S * S))).toBe(0);
  });
});

describe('pops and glides', () => {
  it('pops up and back to exactly 1, and dips for a negative one', () => {
    expect(popScale(0, 0.12)).toBe(1);
    const peak = Math.max(...Array.from({ length: 34 }, (_, i) => popScale((i / 34) * POP_S, 0.12)));
    expect(peak).toBeGreaterThan(1.08);
    expect(peak).toBeLessThan(1.15);
    expect(popScale(POP_S, 0.12)).toBe(1);
    expect(popScale(Infinity, 0.12)).toBe(1);
    expect(popScale(NaN, 0.12)).toBe(1);
    expect(popScale(POP_S * 0.3, -0.05)).toBeLessThan(1);
  });

  it('glides the same on a 30, 60 or 144 Hz screen, and not at all while paused', () => {
    const run = (hz: number) => {
      let v = 0;
      for (let i = 0; i < hz * 0.5; i++) v = glide(v, 1, 1 / hz, 7);
      return v;
    };
    expect(run(60)).toBeCloseTo(run(30), 6);
    expect(run(144)).toBeCloseTo(run(30), 6);
    expect(glide(0.3, 1, 0, 7)).toBe(0.3);
    // and lands
    let v = 0;
    for (let i = 0; i < 300; i++) v = glide(v, 0.6, 1 / 60, 7);
    expect(v).toBe(0.6);
  });
});

describe('sparks off the split', () => {
  const seq = () => {
    let i = 0;
    return () => ((i++ * 0.37) % 1);
  };

  it('throws none while paused, however hard the split is pushed', () => {
    const s = new Sparks(seq());
    for (let i = 0; i < 200; i++) s.update(0, 100, 10, 12, 1, 1);
    expect(s.list.length).toBe(0);
  });

  it('throws toward the side giving ground, never more than the cap', () => {
    const s = new Sparks(seq());
    for (let i = 0; i < 120; i++) s.update(1 / 60, 100, 10, 12, 0.5, 1);
    expect(s.list.length).toBeGreaterThan(0);
    expect(s.list.length).toBeLessThanOrEqual(SPARK_CAP);
    expect(s.list.every((p) => p.vx > 0)).toBe(true);
    const l = new Sparks(seq());
    for (let i = 0; i < 30; i++) l.update(1 / 60, 100, 10, 12, -0.5, 1);
    expect(l.list.every((p) => p.vx < 0)).toBe(true);
  });

  it('throws as many a second on a 144 Hz screen as on a 60 Hz one', () => {
    const count = (hz: number) => {
      const s = new Sparks(seq());
      let made = 0, before = 0;
      for (let i = 0; i < hz * 0.25; i++) {
        s.update(1 / hz, 100, 10, 12, 0.5, 1);
        made += Math.max(0, s.list.length - before);
        before = s.list.length;
      }
      return made;
    };
    expect(Math.abs(count(144) - count(60))).toBeLessThanOrEqual(1);
  });

  it('throws none on the battery saver (mul 0) or with the split at rest, and dies out', () => {
    const s = new Sparks(seq());
    for (let i = 0; i < 60; i++) s.update(1 / 60, 100, 10, 12, 0.5, 0);
    expect(s.list.length).toBe(0);
    for (let i = 0; i < 30; i++) s.update(1 / 60, 100, 10, 12, 0.5, 1);
    expect(s.list.length).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) s.update(1 / 60, 100, 10, 12, 0, 1);
    expect(s.list.length).toBe(0);
  });
});

describe('the top bar in a match', () => {
  it('holds its glide and its sparks still while paused', () => {
    const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
    const r = new Renderer(app as unknown as Application);
    const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
    r.setView(eng, TEAM_BLUE);
    r.draw(eng, 0, 1 / 30);
    const top = (r as unknown as { hud: { top: { k: number; sparks: Sparks } } }).hud.top;
    // the split shown far from the true one, as after a big swing of tiles
    top.k = 0.05;
    for (let i = 0; i < 60; i++) r.draw(eng, 0, 0);
    expect(top.k).toBe(0.05);
    expect(top.sparks.list.length).toBe(0);
    for (let i = 0; i < 6; i++) r.draw(eng, 0, 1 / 60);
    expect(top.k).toBeGreaterThan(0.05);
    expect(top.sparks.list.length).toBeGreaterThan(0);
    // and a new match starts with the split where it is, nothing gliding
    const next = new Engine({ seed: 6, aiBlue: false, aiRed: false });
    r.setView(next, TEAM_BLUE);
    r.draw(next, 0, 1 / 60);
    expect(top.sparks.list.length).toBe(0);
    r.destroy();
  });
});

describe("the bottom bar's motion (ui-fix B)", () => {
  it('rolls a number to its new value in a quarter second, never backwards', () => {
    const r = new Roll();
    r.set(100);
    expect(r.tick(1 / 60)).toBe(100);
    r.set(160);
    let last = 100;
    for (let t = 0; t < ROLL_S - 1e-6; t += 1 / 60) {
      const v = r.tick(1 / 60);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    r.tick(1 / 60);
    expect(r.v).toBe(160);
    expect(r.moving).toBe(false);
    // a new target mid-roll starts from where it is drawn
    r.set(40);
    r.tick(ROLL_S / 2);
    const mid = r.v;
    expect(mid).toBeLessThan(160);
    r.set(0);
    expect(r.tick(0)).toBe(mid);
    // paused it holds; a snap lands at once
    r.tick(0);
    expect(r.v).toBe(mid);
    r.set(77, true);
    expect(r.v).toBe(77);
  });

  it('fades the quest light and the gold rim out instead of switching them off', () => {
    expect(questFlash(-1)).toBe(0);
    expect(questFlash(0)).toBe(1);
    expect(questFlash(QUEST_FLASH_S)).toBe(0);
    let prev = 1;
    for (let a = 0.05; a < QUEST_FLASH_S; a += 0.05) {
      const v = questFlash(a);
      expect(v).toBeLessThan(prev);
      expect(v).toBeGreaterThan(0);
      prev = v;
    }
    expect(goldRim(0)).toBe(0);
    expect(goldRim(GOLD_RIM_S)).toBe(1);
    expect(goldRim(GOLD_RIM_S / 2)).toBeGreaterThan(0.5);
    expect(goldRim(GOLD_RIM_S / 2)).toBeLessThan(1);
  });

  it('brings the first-match labels in, holds them, and takes them out', () => {
    expect(introAlpha(0)).toBe(0);
    expect(introAlpha(INTRO_IN / 2)).toBeGreaterThan(0);
    expect(introAlpha(INTRO_IN / 2)).toBeLessThan(1);
    expect(introAlpha(INTRO_S / 2)).toBe(1);
    expect(introAlpha(INTRO_S - INTRO_OUT / 2)).toBeLessThan(1);
    expect(introAlpha(INTRO_S)).toBe(0);
  });

  it('veils the first-match labels under the card popup and brings them back, both at the fade-in speed', () => {
    expect(introVeil(1, INTRO_IN / 2, true)).toBeCloseTo(0.5);
    expect(introVeil(0.2, 1, true)).toBe(0);
    expect(introVeil(0, INTRO_IN / 2, false)).toBeCloseTo(0.5);
    expect(introVeil(0.9, 1, false)).toBe(1);
    // paused (dt 0) or a stray negative dt: it holds
    expect(introVeil(0.4, 0, true)).toBe(0.4);
    expect(introVeil(0.4, -1, false)).toBe(0.4);
  });

  it('keeps the top bar still with reduced motion on: no sparks, no pops, the split snapped', () => {
    // the OS asking for it (motion.ts reads matchMedia, and keeps the query it got: hence the getter)
    let calm = true;
    const g = globalThis as { matchMedia?: unknown };
    const had = g.matchMedia;
    g.matchMedia = () => ({ get matches() { return calm; } });
    try {
      const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
      const r = new Renderer(app as unknown as Application);
      const eng = new Engine({ seed: 5, aiBlue: false, aiRed: false });
      r.setView(eng, TEAM_BLUE);
      r.draw(eng, 0, 1 / 30);
      const top = (r as unknown as { hud: { top: { k: number; sparks: Sparks } } }).hud.top;
      top.k = 0.05;
      for (let i = 0; i < 30; i++) r.draw(eng, 0, 1 / 60);
      expect(top.k).not.toBe(0.05);
      expect(top.sparks.list.length).toBe(0);
      r.destroy();
    } finally {
      calm = false;
      g.matchMedia = had;
    }
  });
});
