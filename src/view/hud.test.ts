import { describe, expect, it } from 'vitest';
import { Container, type Application, type Text } from 'pixi.js';
import { Engine } from '../sim/engine';
import { PHASE_PLAY, TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { type Num } from './digits';
import { BOTTOM_BTNS_W, goldFs, goldSlotW, goldSlotX, GOLD_POP_MAX, QUEST_ROOM, shakeRoom } from './hud';
import { INTRO_S } from './hudFx';
import { hudIntro } from './hudIntro';
import { HUD_MIN_PX } from './pen';
import { Renderer } from './renderer';

// The HUD built and drawn headless (canvasFakes.ts), over the screens the game is given: a phone
// upright and sideways, a tablet, two desktops, and the thumbnail-sized frames a portal's preview
// panel hands it. Nothing the HUD draws may leave the screen: the bars are the only place the
// player's own fingers do not reach, and a slot's wooden frame hanging off the bottom edge was the
// one thing the eye catches at a glance.

installCanvas();
const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
const SIZES: [number, number][] = [
  [390, 844], // a phone upright
  [844, 390], // the same phone sideways
  [768, 1024], // a tablet
  [1920, 1080], // a desktop
  [2560, 1080], // an ultrawide one
  [320, 180], // a portal's preview panel
  [240, 400], // a panel narrower still
];

/** Draws a match on a screen of this size and returns the HUD's children, with their bounds. */
function hudOn(r: Renderer, w: number, h: number, status = true): { name: string; x0: number; y0: number; x1: number; y1: number }[] {
  app.screen.width = w;
  app.screen.height = h;
  const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
  r.setView(eng, TEAM_BLUE);
  r.status = status ? { text: '42 ms' } : null;
  // far enough in for the quest, the gold and the wave countdown to be saying something
  for (let i = 0; i < 120; i++) {
    eng.step([]);
    for (const e of eng.events) r.onEvent(e);
    r.draw(eng, 0.5, 1 / 30, { look: true });
  }
  const root = (r as unknown as { hud: { root: Container } }).hud.root;
  return root.children
    .filter((c) => c.visible)
    .map((c) => {
      const b = c.getBounds();
      return { name: c.constructor.name, x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height };
    })
    .filter((b) => b.x1 > b.x0 && b.y1 > b.y0);
}

// the steady layout: the first match's labels (hudIntro.ts) have been seen; they have their own test
hudIntro.seen = true;

describe('hud layout', () => {
  it('keeps every part of the bars on screen, whatever the screen is', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of SIZES) {
      const parts = hudOn(r, w, h);
      expect(parts.length).toBeGreaterThan(4);
      for (const p of parts) {
        const where = `${w}x${h} ${p.name} ${p.x0.toFixed(0)},${p.y0.toFixed(0)}..${p.x1.toFixed(0)},${p.y1.toFixed(0)}`;
        expect(p.x0, where).toBeGreaterThanOrEqual(-0.5);
        expect(p.y0, where).toBeGreaterThanOrEqual(-0.5);
        expect(p.x1, where).toBeLessThanOrEqual(w + 0.5);
        expect(p.y1, where).toBeLessThanOrEqual(h + 0.5);
      }
    }
    r.destroy();
  });

  // D79, D148: one thing is loud on the plaque. It was the seconds to the next wave while the time
  // played sat small beside it; now each map has a time limit and the time left is that thing, its
  // label quiet in front of it. If that ever swaps back, this fails.
  it('says the time left louder than its label, and never on top of it', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of SIZES) {
      hudOn(r, w, h);
      const hud = (r as unknown as { hud: { texts: Map<string, Container>; nums: Map<string, Container> } }).hud;
      const num = hud.nums.get('clock')!, txt = hud.texts.get('tleft') as Text;
      // the test canvas has neither the glyph sheet nor real fonts: compare the sizes they were set to
      const ch = (num as unknown as { kH: number }).kH, fs = Number(txt.style.fontSize);
      expect(num.visible).toBe(true);
      // a thumbnail-sized preview has no room for the label: the time alone, then
      if (!txt.visible) continue;
      const lb = txt.getBounds(), clock = num.getBounds();
      const where = `${w}x${h} label ${fs.toFixed(1)} clock ${ch.toFixed(1)}`;
      // 1.3, not 1.5: the label is held at 12 px (ui-fix B) and on a 48 px rail the plaque holds a
      // clock of 16, so where the rail is that slim the gap is a third, not a half
      expect(ch, where).toBeGreaterThan(fs * 1.3);
      expect(lb.x + lb.width, `${w}x${h} label ends ${(lb.x + lb.width).toFixed(0)}, clock starts ${clock.x.toFixed(0)}`).toBeLessThanOrEqual(clock.x + 0.5);
    }
    r.destroy();
  });

  it('leaves the play area between the bars clear', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of SIZES) {
      // the link line is the one thing drawn outside the bars, just over the bottom one
      const parts = hudOn(r, w, h, false);
      const cam = r.cam;
      expect(cam.hudTop + cam.hudBot).toBeLessThan(h);
      // the two shared Graphics hold both bars at once (the rails, the frames), so they span the
      // screen by design; every text and number belongs to one bar alone
      for (const p of parts.filter((q) => q.name !== 'Graphics')) {
        const inTop = p.y1 <= cam.hudTop + 0.5;
        const inBot = p.y0 >= h - cam.hudBot - 0.5;
        expect(inTop || inBot, `${w}x${h} ${p.name} ${p.y0.toFixed(0)}..${p.y1.toFixed(0)} bars ${cam.hudTop.toFixed(0)}/${cam.hudBot.toFixed(0)}`).toBe(true);
      }
    }
    r.destroy();
  });

  // ui-fix B: nothing the HUD says is under 12 px on the smallest phone the game is played on
  it('writes nothing under 12 px on a 360 x 640 phone', () => {
    const r = new Renderer(app as unknown as Application);
    hudOn(r, 360, 640);
    const hud = (r as unknown as { hud: { texts: Map<string, Text>; nums: Map<string, Container> } }).hud;
    let seen = 0;
    for (const [key, t] of hud.texts) {
      if (!t.visible) continue;
      seen++;
      expect(Number(t.style.fontSize) * t.scale.x, `${key} ${t.text}`).toBeGreaterThanOrEqual(HUD_MIN_PX - 1e-6);
    }
    for (const [key, n] of hud.nums) {
      if (!n.visible) continue;
      seen++;
      // a picture number's height is its font size times 1.1, give or take its sheet's 7% (digits.ts)
      expect((n as unknown as { kH: number }).kH, key).toBeGreaterThanOrEqual(HUD_MIN_PX);
    }
    expect(seen).toBeGreaterThan(6);
    r.destroy();
  });

  it('makes the gold pill as wide as its number at the biggest pop', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of [[360, 640], [1280, 720]] as const) {
      app.screen.width = w;
      app.screen.height = h;
      for (const gold of [7, 480, 12345]) {
        // a new match each time, so the gold lands on its value at once; dt 0, so the pop holds
        const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
        r.setView(eng, TEAM_BLUE);
        eng.team[TEAM_BLUE]!.gold = gold;
        r.juice.goldPop = 1;
        r.juice.lastGold = gold;
        r.draw(eng, 0.5, 0, { look: true });
        const hud = (r as unknown as { hud: { gw: number; nums: Map<string, Num> } }).hud;
        const n = hud.nums.get('gold')!;
        expect(n.scale.x).toBeCloseTo(GOLD_POP_MAX, 5);
        const right = n.x + n.numW * n.scale.x, slotRight = goldSlotX(w, hud.gw) + hud.gw;
        expect(right, `${w}x${h} ${gold}`).toBeLessThanOrEqual(slotRight);
        expect(hud.gw).toBeGreaterThanOrEqual(goldSlotW(1, 0));
        // and its frame stays clear of the pause button
        expect(slotRight + 3, `${w}x${h} ${gold}`).toBeLessThanOrEqual(w - BOTTOM_BTNS_W);
      }
    }
    r.destroy();
  });

  it('keeps the gold pill centred where it can, and off the round buttons where it cannot', () => {
    // a 390 px phone: room either side, so centred
    expect(goldSlotX(390, 127)).toBeCloseTo(390 / 2 - 127 / 2, 6);
    expect(goldSlotX(1280, 200)).toBeCloseTo(540, 6);
    // a 360 px phone: centred it touched the pause button; it moves just left of it
    const x = goldSlotX(360, 127);
    expect(x).toBeLessThan(360 / 2 - 127 / 2);
    expect(x + 127 + 3).toBeLessThanOrEqual(360 - BOTTOM_BTNS_W);
    // and never off the left edge, even where nothing fits
    expect(goldSlotX(200, 150)).toBe(8);
  });

  it('moves the pill clear of the speed button in a replay too', () => {
    // index.html: the speed button 126 px in and 50 across, so the row reaches 176 px in
    const x = goldSlotX(390, 127, 176);
    expect(x + 127 + 3 + 4).toBeLessThanOrEqual(390 - 176);
    expect(goldSlotX(1280, 200, 176)).toBeCloseTo(540, 6);
  });

  it('shakes a refused buy only as far as the quest sign and the buttons leave room', () => {
    // a 360 px phone: the pill pushed against the buttons, the quest 8 px to its left
    const W = 360, gw = 127, gx = goldSlotX(W, gw), qRight = gx - 8 - 3;
    const room = shakeRoom(W, gx, gw, qRight);
    expect(room).toBeGreaterThan(0);
    // its frame (3 px round the slot) stays 1 px off both at the widest swing
    expect(gx - room - 3).toBeGreaterThanOrEqual(qRight + 1 - 1e-9);
    expect(gx + room + gw + 3).toBeLessThanOrEqual(W - BOTTOM_BTNS_W - 1 + 1e-9);
    // a wide screen with the quest hidden: room for the whole 9 px shake
    expect(shakeRoom(1280, goldSlotX(1280, 200), 200, -Infinity)).toBeGreaterThan(9);
  });

  it('still shows the quest beside three digits of gold on a 360 x 640 phone', () => {
    const r = new Renderer(app as unknown as Application);
    app.screen.width = 360;
    app.screen.height = 640;
    const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
    r.setView(eng, TEAM_BLUE);
    eng.team[TEAM_BLUE]!.gold = 250;
    r.draw(eng, 0.5, 0, { look: true });
    const hud = (r as unknown as { hud: { gw: number; texts: Map<string, Text> } }).hud;
    const q = hud.texts.get('quest')!;
    expect(q.visible).toBe(true);
    expect(q.getBounds().x + q.getBounds().width).toBeLessThanOrEqual(goldSlotX(360, hud.gw) - 3);
    r.destroy();
  });

  // On a 390 px phone held upright the buttons pushed the pill so far left that the quest had 77 px,
  // under the 80 it shows from: the sign came and went with a few px of the pill.
  // With four digits the pill grew by one and the quest dropped to 68 px on that phone: hidden again,
  // and back each time the gold went under 1000.
  it('keeps the quest its room beside the gold on phones held upright, four digits too', () => {
    const r = new Renderer(app as unknown as Application);
    for (const [w, h] of [[360, 640], [375, 667], [390, 844], [414, 896], [844, 390]] as const) {
      for (const gold of [60, 250, 999, 1000, 9999]) {
        app.screen.width = w;
        app.screen.height = h;
        const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
        r.setView(eng, TEAM_BLUE);
        eng.team[TEAM_BLUE]!.gold = gold;
        r.draw(eng, 0.5, 0, { look: true });
        const hud = (r as unknown as { hud: { gw: number; texts: Map<string, Text> } }).hud;
        expect(hud.texts.get('quest')!.visible, `${w}x${h} ${gold}`).toBe(true);
        // the sign's room: the pill's left edge less its frame and the gaps either side (hud.ts
        // quest), well clear of the 80 px it shows from; QUEST_ROOM from a 375 px phone up (the
        // probe's height snaps to the digit sheet's sizes, up to 7% off), on a 360 px one the
        // gold is at its floor
        // gold, and with four digits more than the 80 it shows from wherever the gold may shrink
        // for that
        const room = goldSlotX(w, hud.gw) - 8 - 8 - 3;
        expect(room, `${w}x${h} ${gold}`).toBeGreaterThanOrEqual(gold > 999 ? 81 : w >= 375 ? QUEST_ROOM * 0.93 : 86);
      }
    }
    r.destroy();
  });

  it("keeps the pill and the gold's size once the gold has had four digits in a match", () => {
    const r = new Renderer(app as unknown as Application);
    app.screen.width = 390;
    app.screen.height = 844;
    const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
    r.setView(eng, TEAM_BLUE);
    const hud = (r as unknown as { hud: { gw: number; gs: number; texts: Map<string, Text> } }).hud;
    const at = (gold: number) => {
      eng.team[TEAM_BLUE]!.gold = gold;
      for (let i = 0; i < 20; i++) r.draw(eng, 0.5, 1 / 30, { look: true });
      return { gw: hud.gw, gs: hud.gs, quest: hud.texts.get('quest')!.visible };
    };
    const three = at(999);
    const four = at(1000);
    expect(four.gs).toBeLessThan(three.gs);
    // back under 1000 and over again: nothing moves, and the sign stays
    for (const gold of [999, 1000, 998, 1003]) expect(at(gold)).toEqual(four);
    // a new match makes room for three again
    const next = new Engine({ seed: 6, aiBlue: true, aiRed: true });
    r.setView(next, TEAM_BLUE);
    next.team[TEAM_BLUE]!.gold = 999;
    r.draw(next, 0.5, 0, { look: true });
    expect(hud.gs).toBe(three.gs);
    r.destroy();
  });

  it('lets the gold give way only where the quest needs it', () => {
    // a wide screen: the gold keeps its size
    expect(goldFs(1280, BOTTOM_BTNS_W, 30, 2.7)).toBe(30);
    // a 390 px phone upright: smaller, and the pill for three digits leaves the quest its room
    const f = goldFs(390, BOTTOM_BTNS_W, 29.7, 2.7);
    expect(f).toBeLessThan(29.7);
    expect(goldSlotX(390, goldSlotW(f, 2.7 * f)) - 19).toBeGreaterThanOrEqual(QUEST_ROOM - 1e-9);
    // never under its floor, however narrow
    expect(goldFs(240, BOTTOM_BTNS_W, 29.7, 2.7)).toBe(22);
    // four digits on a 360 px phone: under that floor, as far as keeps the sign showing
    const f4 = goldFs(360, BOTTOM_BTNS_W, 29.7, 3.6);
    expect(f4).toBeLessThan(22);
    expect(f4).toBeGreaterThanOrEqual(16);
    expect(goldSlotX(360, goldSlotW(f4, 3.6 * f4)) - 19).toBeGreaterThan(80);
    // a size already under the floor is left alone
    expect(goldFs(240, BOTTOM_BTNS_W, 14, 2.7)).toBe(14);
  });

  it('names the badges and the bar the first match only, for a few seconds of play', () => {
    const r = new Renderer(app as unknown as Application);
    app.screen.width = 390;
    app.screen.height = 844;
    const eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
    r.setView(eng, TEAM_BLUE);
    hudIntro.seen = false;
    let calls = 0;
    hudIntro.onSeen = () => calls++;
    const hud = (r as unknown as { hud: { texts: Map<string, Text> } }).hud;
    const shown = () => ['introA', 'introB', 'introL'].filter((k) => hud.texts.get(k)?.visible).length;
    let most = 0, playT = 0;
    for (let i = 0; i < 30 * 12; i++) {
      eng.step([]);
      r.draw(eng, 0.5, 1 / 30, { look: true });
      if (eng.phase === PHASE_PLAY) playT += 1 / 30;
      if (eng.phase !== PHASE_PLAY) expect(shown(), 'before play').toBe(0);
      if (playT > 1 && playT < INTRO_S - 1) {
        most = Math.max(most, shown());
        for (const k of ['introA', 'introB', 'introL']) {
          const b = hud.texts.get(k)!.getBounds();
          expect(b.x, k).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width, k).toBeLessThanOrEqual(390);
        }
        // the right badge's word stays left of the overview button (overview.ts, under the rail)
        if (r.cam.canZoom) expect(hud.texts.get('introB')!.getBounds().x + hud.texts.get('introB')!.getBounds().width).toBeLessThanOrEqual(390 - 60);
      }
    }
    expect(playT).toBeGreaterThan(INTRO_S + 1);
    expect(most).toBe(3);
    expect(shown()).toBe(0);
    expect(hudIntro.seen).toBe(true);
    expect(calls).toBe(1);
    // and the next match says nothing
    r.setView(new Engine({ seed: 6, aiBlue: true, aiRed: true }), TEAM_BLUE);
    hudIntro.onSeen = null;
    r.destroy();
  });
});
