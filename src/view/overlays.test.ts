import { beforeAll, describe, expect, it } from 'vitest';
import { Container, type Application } from 'pixi.js';
import { LANGS, loadLang, setLang, T } from '../shared/i18n';
import { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { TEAM_BLUE, TEAM_RED, UNITS, type UnitKey } from '../sim/rules';
import type { SimEvent } from '../sim/types';
import { installCanvas } from '../test/canvasFakes';
import { Renderer } from './renderer';
import { AGE_PRI, placeFloat } from './floatLayout';
import { BANNER_PEAK } from './banners';
import { cardLook, DMG_HOLD, DMG_LIFE, DMG_POP_K, DMG_POP_S, dmgAlpha, dmgLook, dmgPop, dmgPri, popDecay, QUEUE_MAX } from './overlays';

// The screen-space juice drawn headless (canvasFakes.ts). Two things here are laid out in fixed
// pixels and so are the ones that break: the "new troop" card, whose three lines share the card's
// right half with no room to spare, and the hint slip above the bottom bar. The card is drawn in
// all thirteen languages, because the name on it is the longest word the game shows anywhere.

installCanvas();
const app = { stage: new Container(), screen: { width: 390, height: 844 }, renderer: { background: { color: 0 }, resolution: 2 } };
/** The card's own size, as CardView draws it. */
const CARD_W = 200, CARD_H = 92;
const SIZES: [number, number][] = [
  [390, 844], // a phone upright
  [844, 390], // the same phone sideways (the card goes top left)
  [768, 1024], // a tablet
  [1920, 1080], // a desktop
  [320, 180], // a portal's preview panel
  [240, 400], // a panel narrower still
];

let r: Renderer;
let eng: Engine;

/** Draws one card pop and hands back the card's container and the Texts on it. */
function card(unit: UnitKey, n: number, w = 390, h = 844): { root: Container; texts: { x0: number; x1: number; y0: number; y1: number }[] } {
  app.screen.width = w;
  app.screen.height = h;
  r.card = { unit, rarity: UNITS[unit].rarity, n, t: 0, life: 9 };
  // twice: the first frame lays the card out, the second proves the layout is not undone
  for (let i = 0; i < 2; i++) r.draw(eng, 0.5, 1 / 30, { look: true });
  const root = (r as unknown as { overlays: { cardView: { root: Container } } }).overlays.cardView.root;
  const texts = root.children
    .filter((c) => c.constructor.name === 'Text')
    .map((c) => {
      const b = c.getBounds();
      return { x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height };
    });
  return { root, texts };
}

beforeAll(() => {
  r = new Renderer(app as unknown as Application);
  eng = new Engine({ seed: 5, aiBlue: true, aiRed: true });
  r.setView(eng, TEAM_BLUE);
  // far enough in for the match to be being played (the hint slip only shows then)
  for (let i = 0; i < 120; i++) {
    eng.step([]);
    r.draw(eng, 0.5, 1 / 30, { look: true });
  }
});

describe('overlays layout', () => {
  it('keeps the new troop card’s three lines on the card, in every language', async () => {
    for (const lang of LANGS) {
      setLang(lang);
      await loadLang();
      for (const unit of Object.keys(UNITS) as UnitKey[]) {
        for (const n of [0, 5]) {
          const { root, texts } = card(unit, n);
          expect(texts.length).toBe(3);
          for (const t of texts) {
            const where = `${lang} ${unit} n=${n}: ${t.x0.toFixed(0)}..${t.x1.toFixed(0)} card ${root.x.toFixed(0)}..${(root.x + CARD_W).toFixed(0)}`;
            expect(t.x0, where).toBeGreaterThanOrEqual(root.x + 80);
            expect(t.x1, where).toBeLessThanOrEqual(root.x + CARD_W - 4);
            expect(t.y0, where).toBeGreaterThanOrEqual(root.y);
            expect(t.y1, where).toBeLessThanOrEqual(root.y + CARD_H);
          }
        }
      }
    }
    setLang('en');
    await loadLang();
  });

  it('keeps the card and the hint slip on screen, whatever the screen is', () => {
    r.hint = 'Tap a card next to a tile you own to flip it, then watch what comes out of it.';
    for (const [w, h] of SIZES) {
      const { root } = card('colossus', 0, w, h);
      const where = `${w}x${h}`;
      expect(root.x, where).toBeGreaterThanOrEqual(0);
      expect(root.x + CARD_W, where).toBeLessThanOrEqual(w);
      expect(root.y, where).toBeGreaterThanOrEqual(0);
      expect(root.y + CARD_H, where).toBeLessThanOrEqual(h);
      const over = (r as unknown as { overlays: { pill: { g: Container }; hintText: Container } }).overlays;
      for (const [name, c] of [['slip', over.pill.g], ['hint', over.hintText]] as const) {
        if (!c.visible) continue;
        const b = c.getBounds();
        if (b.width <= 0) continue;
        expect(b.x, `${where} ${name}`).toBeGreaterThanOrEqual(-0.5);
        expect(b.x + b.width, `${where} ${name}`).toBeLessThanOrEqual(w + 0.5);
        expect(b.y + b.height, `${where} ${name}`).toBeLessThanOrEqual(h - r.cam.hudBot + 0.5);
      }
    }
    r.hint = null;
  });

  it('keeps the 金币不足 slip off the hint slip through its whole pop, in every language', async () => {
    const box = (c: Container) => {
      const b = c.getBounds();
      return { x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height };
    };
    const parts = r as unknown as { goldSlip: { root: Container }; overlays: { pill: { g: Container } } };
    for (const lang of LANGS) {
      setLang(lang);
      await loadLang();
      r.hint = T('tip_event'); // among the longest: two lines on a small phone
      for (const [w, h] of [[360, 640], [390, 844], [844, 390]] as [number, number][]) {
        app.screen.width = w;
        app.screen.height = h;
        r.draw(eng, 0.5, 1 / 30, { look: true });
        r.needGold(false);
        for (let k = 0; k < 20; k++) {
          r.draw(eng, 0.5, 1 / 60, { look: true });
          const slip = parts.goldSlip.root, pill = parts.overlays.pill.g;
          if (!slip.visible || !pill.visible) continue;
          const a = box(slip), b = box(pill);
          const apart = a.x1 <= b.x0 || a.x0 >= b.x1 || a.y1 <= b.y0 || a.y0 >= b.y1;
          const where = `${lang} ${w}x${h} frame ${k}: slip ${a.y0.toFixed(1)}..${a.y1.toFixed(1)} hint ${b.y0.toFixed(1)}..${b.y1.toFixed(1)}`;
          expect(apart, where).toBe(true);
        }
      }
    }
    r.hint = null;
    setLang('en');
    await loadLang();
  });
});

// A damage number belongs to the tile it was dealt on. A besieged castle takes the biggest hits
// of the match, and the two offer cards hang in the row right above it: the number used to float
// a whole row up and cover the prices the player had to read at exactly that moment.
describe('damage numbers', () => {
  /** The row pitch, and how far an offer card reaches below its own tile centre
   *  (offers.ts: PLQ cy -0.07, h 1.08). A card above a target therefore ends at -1.03. */
  const ROW = 1.5, PLAQUE_BOTTOM = 0.47;
  const CARD_ABOVE = -ROW + PLAQUE_BOTTOM;
  /** A camera zoomed in far enough that the pixel floor never applies. */
  const SCALE = 120;

  /** The top edge of the number, in view units above its target. The pop is drawn as Overlays
   *  draws it (dmgPop): full at the hit (or at a merge, which resets the age too), settling on
   *  easeOut over DMG_POP_S. It was a straight line down over 1/6 s; the eased one is never bigger
   *  at any age, so the constraint below holds as before and is now checked against the real curve. */
  const topEdge = (age: number, scale: number) => {
    const look = dmgLook(age, scale);
    return -look.lift - ((look.px / scale) * (1 + dmgPop(age))) / 2;
  };

  it('stays clear of the offer cards in the row above, at every zoom and all through its life', () => {
    // 15 px a tile is the overview scale on a phone; the pixel floor bites hardest below it
    for (const scale of [8, 12, 15.3, 19.3, 29.1, 60, SCALE]) {
      for (let age = 0; age <= DMG_LIFE + 1e-9; age += 0.02) {
        expect(topEdge(age, scale)).toBeGreaterThan(CARD_ABOVE);
      }
    }
  });

  it('floats upward off its target and never falls back onto the tile below', () => {
    const a = dmgLook(0, SCALE).lift, b = dmgLook(DMG_LIFE, SCALE).lift;
    expect(b).toBeGreaterThan(a);
    expect(a).toBeGreaterThan(0);
    // past its life the rise is held, so a stray frame cannot push it into the row above
    expect(dmgLook(DMG_LIFE * 3, SCALE).lift).toBe(b);
  });

  it('holds a pixel floor so a small board still shows the number, but never over the cap', () => {
    // a board drawn small: the floor lifts the number back to a readable size
    expect(dmgLook(0, 25).px).toBe(13);
    expect(dmgLook(0, SCALE).px).toBe(SCALE * 0.4);
    // zoomed further out the floor would be two thirds of a tile; the cap wins
    for (const scale of [8, 12, 15.3]) expect(dmgLook(0, scale).px / scale).toBeLessThanOrEqual(0.62);
  });
});

describe('the eased screen juice', () => {
  it('settles the gold pill\'s pop in about 0.2 s, never overshooting, from either side', () => {
    let up = 1, down = -0.5;
    const ups = [up], downs = [down];
    for (let i = 0; i < 20; i++) {
      up = popDecay(up, 1 / 60);
      down = popDecay(down, 1 / 60);
      ups.push(up);
      downs.push(down);
    }
    for (let i = 1; i < ups.length; i++) {
      expect(ups[i]).toBeLessThanOrEqual(ups[i - 1]!);
      expect(ups[i]).toBeGreaterThanOrEqual(0);
      expect(downs[i]).toBeGreaterThanOrEqual(downs[i - 1]!);
      expect(downs[i]).toBeLessThanOrEqual(0);
    }
    expect(ups[12]).toBe(0); // 0.2 s
    expect(downs[8]).toBe(0); // 0.13 s
    // easeOut (quadratic): over half of it gone in the first third
    expect(ups[4]!).toBeLessThan(0.5);
    // the same curve whatever the frame rate
    expect(popDecay(popDecay(1, 0.05), 0.05)).toBeCloseTo(popDecay(1, 0.1), 9);
  });

  it('slides the troop card in on easeOut and out on easeIn', () => {
    expect(cardLook(0, 2)).toBe(0);
    expect(cardLook(0.2, 2)).toBeCloseTo(1, 9);
    expect(cardLook(0.05, 2)).toBeGreaterThan(0.5);
    expect(cardLook(1, 2)).toBe(1);
    expect(cardLook(2 - 0.125, 2)).toBeGreaterThan(0.5);
    expect(cardLook(2, 2)).toBe(0);
  });

  it('pops a damage number on easeOut, none with reduced motion, and fades it at the end', () => {
    expect(dmgPop(0)).toBeCloseTo(DMG_POP_K, 9);
    expect(dmgPop(DMG_POP_S)).toBe(0);
    expect(dmgPop(DMG_POP_S / 3)).toBeLessThan(DMG_POP_K / 2);
    expect(dmgPop(0, true)).toBe(0);
    expect(dmgAlpha(0)).toBe(1);
    expect(dmgAlpha((DMG_LIFE * 2) / 3)).toBe(1);
    expect(dmgAlpha(DMG_LIFE)).toBe(0);
    // reduced motion: the number stands where it starts
    expect(dmgLook(DMG_LIFE / 2, 120, true).lift).toBe(dmgLook(0, 120, true).lift);
  });

  it('holds a new damage number against a newcomer of another target for DMG_HOLD, then lets it age', () => {
    expect(dmgPri(0, 0)).toBe(1);
    expect(dmgPri(DMG_HOLD - 0.01, DMG_HOLD - 0.01)).toBe(1);
    expect(dmgPri(DMG_HOLD + 0.1, DMG_HOLD + 0.1)).toBeCloseTo(1 - (AGE_PRI * (DMG_HOLD + 0.1)) / DMG_LIFE, 9);
    // a merge re-pops it (t back to 0) but does not stretch its hold: past it, a newcomer wins
    expect(dmgPri(DMG_HOLD + 0.1, 0.05)).toBeLessThan(1);
    const live = (age: number, t: number) => ({ x: 0, y: 0, w: 0.4, h: 0.4, pri: dmgPri(age, t), evict() {}, refresh() {} });
    const nb = { x: 0.1, y: 0, w: 0.4, h: 0.4, pri: 1 };
    expect(placeFloat(nb, [live(0.1, 0.1)], 0).kind).toBe('drop');
    expect(placeFloat(nb, [live(DMG_HOLD + 0.05, 0.05)], 0).kind).toBe('place');
    // its own target's next number, past the merge window (0.4 s) but inside the hold, takes its
    // place: the hold is only against another target's
    const own = (age: number, t: number) => ({ ...live(age, t), pri: dmgPri(age, t, true) });
    expect(dmgPri(0.42, 0.42, true)).toBeLessThan(1);
    expect(placeFloat(nb, [own(0.42, 0.42)], 0).kind).toBe('place');
    expect(placeFloat(nb, [live(0.42, 0.42)], 0).kind).toBe('drop');
  });

  describe('damage numbers drawn', () => {
    type Dmg = { v: number; out?: number };
    const ov = () => r as unknown as { overlays: { dmg: Map<number, Dmg>; queued(id: number): boolean; reset(): void } };
    /** The number up now for `id`, not one on its way out. */
    const up = (id: number) => {
      const d = ov().overlays.dmg.get(id);
      return d && d.out === undefined ? d.v : undefined;
    };
    const hit = (id: number, amount: number, x: number, y = 6) =>
      r.onEvent({ type: 'dmg', id, amount, x: x * FP, y: y * FP, team: TEAM_RED } as SimEvent);
    const frames = (n: number) => {
      for (let i = 0; i < n; i++) r.draw(eng, 0.5, 1 / 30, { look: true });
    };
    const A = 9001, B = 9002;

    it('shows a second hit on the same target between the merge window and the hold', () => {
      ov().overlays.reset();
      hit(A, 5, 4);
      expect(up(A)).toBe(5);
      frames(13); // 0.433 s: past the 0.4 s merge window, inside the 0.45 s hold
      hit(A, 7, 4);
      // its own number used to hold against it, and the 7 went unseen
      expect(up(A)).toBe(7);
    });

    it('queues a neighbour’s number held off by another target’s, adds up its hits, shows it after the hold', () => {
      ov().overlays.reset();
      hit(A, 5, 4);
      hit(B, 9, 4.2); // its number would cover A's, which holds its place
      expect(up(B)).toBeUndefined();
      expect(ov().overlays.queued(B)).toBe(true);
      frames(5);
      hit(B, 4, 4.2); // a kill blow while it waits: added, not lost
      expect(ov().overlays.queued(B)).toBe(true);
      frames(Math.ceil(DMG_HOLD * 30)); // A's hold is over
      expect(up(B)).toBe(13);
      expect(ov().overlays.queued(B)).toBe(false);
      // and a target off by itself is never queued
      hit(A + 10, 3, 1, 2);
      expect(up(A + 10)).toBe(3);
      expect(ov().overlays.queued(A + 10)).toBe(false);
    });

    it('lets a queued number give up after QUEUE_MAX when it never finds room', () => {
      ov().overlays.reset();
      // no room the whole time (a word, weightier than any number, over the spot)
      const q = r as unknown as { overlays: { enqueue(id: number, x: number, y: number, v: number, c: string): void; flushQueue(dt: number, place: () => boolean): void } };
      q.overlays.enqueue(B, 0, 0, 1, '#fff');
      for (let t = 0; t <= QUEUE_MAX + 0.1; t += 1 / 30) q.overlays.flushQueue(1 / 30, () => false);
      expect(ov().overlays.queued(B)).toBe(false);
      ov().overlays.reset();
    });
  });

  it('keeps a banner that only just fits inside the side margins all through its pop', () => {
    r.card = null;
    for (const W of [320, 390, 240]) {
      app.screen.width = W;
      app.screen.height = 844;
      r.banner('ПОБЕДА '.repeat(7).trim());
      const box = (r as unknown as { overlays: { banners: { box: Container; reset(): void } } }).overlays.banners;
      let peak = 0, maxW = 0;
      for (let i = 0; i < 20; i++) {
        r.draw(eng, 0.5, 1 / 60, { look: true });
        const v = box.box.children[0]!;
        const b = v.getBounds();
        peak = Math.max(peak, v.scale.x);
        maxW = Math.max(maxW, b.width);
        const where = `W=${W} frame ${i}: ${b.x.toFixed(1)}..${(b.x + b.width).toFixed(1)}`;
        expect(b.x, where).toBeGreaterThanOrEqual(12 - 0.01);
        expect(b.x + b.width, where).toBeLessThanOrEqual(W - 12 + 0.01);
      }
      // it was shrunk to fit at its pop's height, and at that height it reaches the margins
      expect(peak).toBeLessThan(BANNER_PEAK);
      expect(maxW).toBeGreaterThan(W - 24 - 0.5);
      box.reset();
    }
    app.screen.width = 390;
  });
});
