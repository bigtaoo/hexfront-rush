// The renderer needs no GPU to be built and stepped: Pixi only uploads anything when something is
// actually rendered, so a stage, a screen size and a fake 2D canvas are enough to watch the camera
// and the per-match juice follow the match.

import { describe, expect, it } from 'vitest';
import { Container, type Application } from 'pixi.js';
import { Engine } from '../sim/engine';
import { TEAM_BLUE } from '../sim/rules';
import { installCanvas } from '../test/canvasFakes';
import { GOLD_SHAKE, GOLD_SHAKE_LIGHT, onField } from './alerts';
import { placeFloat, type LiveBox } from './floatLayout';
import { Renderer } from './renderer';

installCanvas();

const fakeApp = (w = 390, h = 844) =>
  ({
    stage: new Container(),
    screen: { width: w, height: h },
    renderer: { background: { color: 0 }, resolution: 2 },
  }) as unknown as Application;

const engine = () => new Engine({ seed: 7, aiBlue: false, aiRed: false });
/** Enough frames for the zoom to finish gliding. */
const settle = (r: Renderer, eng: Engine): void => {
  for (let i = 0; i < 200; i++) r.draw(eng, 0, 0.016);
};

describe('renderer', () => {
  it('clears the juice of a match without moving the camera', () => {
    // online, a lag spike: the sim is fast-forwarded through the backlog and the juice of those
    // ticks is thrown away (matchLoop.ts). The camera is not juice -- clearing `overview` and `zoomK`
    // but not the scale left the match drawn at the overview's zoom for good, with `fitAll` true,
    // so nothing panned at all.
    const r = new Renderer(fakeApp());
    const eng = engine();
    r.setView(eng, TEAM_BLUE);
    r.draw(eng, 0, 0.016);
    const play = r.cam.scale;
    expect(r.cam.fitAll).toBe(false);

    r.setOverview(true);
    settle(r, eng);
    expect(r.cam.scale).toBeCloseTo(r.cam.fitScale, 9);

    r.status = { text: 'anything' };
    r.hint = 'anything';
    r.reset();
    expect(r.status).toBe(null);
    expect(r.hint).toBe(null);
    // the player is still looking at the whole map, and can still zoom back in
    expect(r.overview).toBe(true);
    expect(r.cam.scale).toBeCloseTo(r.cam.fitScale, 9);
    r.setOverview(false);
    settle(r, eng);
    expect(r.cam.scale).toBeCloseTo(play, 9);
    expect(r.cam.fitAll).toBe(false);
    r.destroy();
  });

  it('starts the next match at play zoom, whatever the last one left open', () => {
    const r = new Renderer(fakeApp());
    const eng = engine();
    r.setView(eng, TEAM_BLUE);
    r.draw(eng, 0, 0.016);
    const play = r.cam.scale;
    r.setOverview(true);
    settle(r, eng);

    const next = engine();
    r.reset();
    r.setView(next, TEAM_BLUE);
    expect(r.overview).toBe(false);
    expect(r.cam.scale).toBeCloseTo(play, 9);
    r.draw(next, 0, 0.016);
    expect(r.cam.scale).toBeCloseTo(play, 9);
    r.destroy();
  });

  it('takes the match furniture off the screen while a panel covers it', () => {
    // The result card used to come up with the clock still reading 1:30, "wave in 15s" counting
    // down, the gold pill, the quest box and the overview button all lit around it -- the board under
    // a panel is a backdrop, like the menu's demo match, and none of that belongs over the card.
    const r = new Renderer(fakeApp());
    const eng = engine();
    r.setView(eng, TEAM_BLUE);
    const view = r as unknown as {
      hud: { root: Container };
      ovBtn: { root: Container };
      overlays: { dmgBox: Container };
    };
    const shown = (): boolean[] => [view.hud.root.visible, view.ovBtn.root.visible, view.overlays.dmgBox.visible];

    r.draw(eng, 0, 0.016);
    expect(shown()).toEqual([true, true, true]);

    r.draw(eng, 0, 0.016, { covered: true });
    expect(shown()).toEqual([false, false, false]);

    // and back, so a pause does not cost the match its bars
    r.draw(eng, 0, 0.016);
    expect(shown()).toEqual([true, true, true]);
  });

  it("keeps the menu's demo match free of bars, panel or not", () => {
    const r = new Renderer(fakeApp());
    const eng = engine();
    r.setView(eng, TEAM_BLUE);
    const view = r as unknown as { hud: { root: Container } };
    r.draw(eng, 0, 0.016, { demo: true, covered: true });
    expect(view.hud.root.visible).toBe(false);
    r.draw(eng, 0, 0.016, { demo: true });
    expect(view.hud.root.visible).toBe(false);
  });
});

describe('renderer, the juice round the match (ui-fix C)', () => {
  type View = {
    hud: { root: Container };
    ovBtn: { root: Container };
    overlays: { dmgBox: Container };
    effects: { floatBoxes(out: LiveBox[]): void };
    events: { floater(x: number, y: number, text: string, color: string, pri?: number): void };
  };
  const setup = () => {
    const r = new Renderer(fakeApp());
    const eng = engine();
    r.setView(eng, TEAM_BLUE);
    r.draw(eng, 0, 0.016);
    return { r, eng, view: r as unknown as View };
  };
  const labels = (view: View): LiveBox[] => {
    const out: LiveBox[] = [];
    view.effects.floatBoxes(out);
    return out;
  };

  it('runs the effects at the sim pace and the camera on the wall clock', () => {
    const { r, eng } = setup();
    const t0 = (r as unknown as { time: number }).time;
    r.draw(eng, 0, 0.01, {}, { pace: 4 });
    expect((r as unknown as { time: number }).time - t0).toBeCloseTo(0.04, 9);
    r.draw(eng, 0, 0.01, {}, { pace: 0 }); // a replay paused: the effects hold
    expect((r as unknown as { time: number }).time - t0).toBeCloseTo(0.04, 9);
  });

  it('keeps the top bar up through a pause, the rest of the furniture off', () => {
    const { r, eng, view } = setup();
    r.draw(eng, 0, 0.016, { covered: true }, { paused: true });
    expect([view.hud.root.visible, view.ovBtn.root.visible, view.overlays.dmgBox.visible]).toEqual([true, false, false]);
    // a result card or settings over the match is not a pause: everything goes
    r.draw(eng, 0, 0.016, { covered: true });
    expect(view.hud.root.visible).toBe(false);
    r.destroy();
  });

  it('floats no number for income, and a surge only when its rate changes', () => {
    const { r, eng, view } = setup();
    const base = eng.blds.find((b) => b.type === 'base' && b.team === TEAM_BLUE)!;
    const pay = (surge: number) => {
      r.onEvent({ type: 'income', team: TEAM_BLUE, x: base.x, y: base.y, amount: 20, surge });
      r.draw(eng, 0, 0.016);
    };
    pay(0);
    expect(labels(view)).toEqual([]);
    pay(25);
    expect(labels(view).map((b) => b.key)).toEqual(['+25%']);
    pay(25);
    expect(labels(view)).toHaveLength(1);
    r.destroy();
  });

  it('never lets two words over the board overlap', () => {
    const { r, view } = setup();
    for (const w of ['Guard down!', '+30', 'Nothing...', 'Gold rush', '+12', 'Back!']) view.events.floater(4, 4, w, '#fff');
    const up = labels(view);
    expect(up.length).toBeGreaterThan(1);
    for (let i = 0; i < up.length; i++) {
      for (let j = i + 1; j < up.length; j++) expect(placeFloat(up[i]!, [up[j]!], 0)).not.toEqual({ kind: 'drop' });
      for (let j = i + 1; j < up.length; j++) {
        const a = up[i]!, b = up[j]!;
        const apart = Math.abs(a.x - b.x) * 2 >= a.w + b.w || Math.abs(a.y - b.y) * 2 >= a.h + b.h;
        expect(apart).toBe(true);
      }
    }
    r.destroy();
  });

  it('shakes the gold pill on a refused buy, lighter on a repeat, its quiet sound throttled', () => {
    const { r, eng } = setup();
    expect(r.needGold(false)).toBe(false);
    expect(r.juice.goldShake).toBe(GOLD_SHAKE);
    r.draw(eng, 0, 0.35);
    expect(r.needGold(true)).toBe(true);
    expect(r.juice.goldShake).toBe(GOLD_SHAKE_LIGHT);
    expect(r.needGold(true)).toBe(false); // the same moment: no second sound
    r.destroy();
  });

  it('keeps the 金币不足 slip on the gold pill, wherever the pill sits and however far it shakes', () => {
    // a replay's speed button on a 360 px phone pushes the pill left of the middle (hud.ts goldSlotX)
    for (const [w, h, btns] of [[390, 844, 0], [360, 640, 176]] as const) {
      const r = new Renderer(fakeApp(w, h));
      const eng = engine();
      r.setView(eng, TEAM_BLUE);
      if (btns) (r as unknown as { hud: { btns: { reserve(): number } } }).hud.btns.reserve = () => btns;
      r.draw(eng, 0, 0.016);
      r.needGold(false);
      const slip = (r as unknown as { goldSlip: { root: Container } }).goldSlip.root;
      for (let i = 0; i < 20; i++) {
        r.draw(eng, 0, 0.016);
        const pill = r.juice.goldPill!;
        expect(slip.visible).toBe(true);
        // the tail's tip on the middle of the pill as drawn this frame, shake and all
        expect(slip.x, `${w} frame ${i}`).toBeCloseTo(pill.x + pill.w / 2, 6);
        expect(slip.y).toBeLessThanOrEqual(pill.y);
        // and the slip's body on screen
        const b = slip.getBounds();
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(w);
      }
      if (btns) expect(r.juice.goldPill!.x + r.juice.goldPill!.w / 2).toBeLessThan(w / 2 - 10);
      r.destroy();
    }
  });

  it('cues a hit on the castle only while the castle is out of sight', () => {
    const { r, eng } = setup();
    const base = eng.blds.find((b) => b.type === 'base' && b.team === TEAM_BLUE)!;
    const hit = (x: number, y: number) => {
      r.onEvent({ type: 'dmg', team: TEAM_BLUE, id: base.id, x, y, amount: 5 });
      return r.takeCastleCue();
    };
    // a point the camera has in the middle of the field (the castle itself starts just under the
    // bottom bar, which is out of sight and so glows too)
    const midY = base.y - 14000;
    const s = r.cam.worldToScreen(r.cam.view(base.x, midY).x, r.cam.view(base.x, midY).y);
    expect(onField(r.cam, s.x, s.y, 40)).toBe(true);
    expect(hit(base.x, midY)).toBe(false);
    expect(hit(base.x, base.y + 1e6)).toBe(true);
    expect(r.takeCastleCue()).toBe(false); // taken
    r.destroy();
  });
});
