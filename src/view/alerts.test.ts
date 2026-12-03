import { afterEach, describe, expect, it } from 'vitest';
import { installCanvas } from '../test/canvasFakes';
import {
  CASTLE_CUE_GAP,
  CastleEdge,
  EDGE_LIFE,
  edgeLook,
  edgePoint,
  GOLD_SHAKE,
  GoldSlip,
  goldPillRect,
  goldShakePx,
  onField,
  REPEAT_GAP,
  SLIP_LIFE,
  slipLook,
} from './alerts';
import type { Camera } from './camera';
import { setMotionPref } from './motion';

// The two screen-space warnings (alerts.ts): the 金币不足 slip on the gold pill and the red edge
// glow when the castle is hit off screen.

installCanvas();
// canvasFakes' document has no documentElement, which setMotionPref marks (motion.ts)
const doc = document as unknown as { documentElement?: unknown };
doc.documentElement ??= { classList: { toggle: () => true } };
afterEach(() => setMotionPref(false));

const cam = { W: 390, H: 844, hudTop: 60, hudBot: 120, scale: 50 };
/** A camera whose view units are screen pixels. */
const flatCam = { ...cam, worldToScreen: (x: number, y: number) => ({ x, y }) } as unknown as Camera;

describe('gold slip', () => {
  it('stands on the gold pill, which keeps hud.ts sums (centred in the bottom bar)', () => {
    const p = goldPillRect(cam);
    expect(p.x + p.w / 2).toBe(cam.W / 2);
    expect(p.y + p.h / 2).toBe(cam.H - cam.hudBot / 2);
    expect(p.w).toBeCloseTo(p.fs * 4.2, 9);
    // a squeezed bar (a portal's preview panel): the pill stays inside it
    const s = goldPillRect({ W: 320, H: 180, hudBot: 40 });
    expect(s.y).toBeGreaterThanOrEqual(180 - 40);
  });

  it('shakes with the pill: full at the start, settling to nothing, none with reduced motion', () => {
    expect(Math.abs(goldShakePx(GOLD_SHAKE))).toBeCloseTo(Math.abs(Math.sin(GOLD_SHAKE * 60) * 22 * GOLD_SHAKE), 9);
    expect(goldShakePx(0)).toBe(0);
    expect(goldShakePx(-1)).toBe(0);
    let peak = 0;
    for (let s = 0.01; s < GOLD_SHAKE / 3; s += 0.001) peak = Math.max(peak, Math.abs(goldShakePx(s)));
    expect(peak).toBeLessThan(2); // the last third barely moves
    setMotionPref(true);
    expect(goldShakePx(0.3)).toBe(0);
  });

  it('fades in, pops, holds and fades out within SLIP_LIFE; no pop with reduced motion', () => {
    expect(slipLook(0).alpha).toBe(0);
    expect(slipLook(0.4)).toEqual({ alpha: 1, scale: expect.closeTo(1, 6) });
    expect(slipLook(SLIP_LIFE - 0.1).alpha).toBeGreaterThan(0);
    expect(slipLook(SLIP_LIFE - 0.1).alpha).toBeLessThan(1);
    expect(slipLook(SLIP_LIFE).alpha).toBe(0);
    const peak = Math.max(...Array.from({ length: 30 }, (_, i) => slipLook(i * 0.01).scale));
    expect(peak).toBeGreaterThan(1);
    for (let t = 0; t < SLIP_LIFE; t += 0.05) expect(slipLook(t, true).scale).toBe(1);
  });

  it('lets the quiet repeat sound play at most once every REPEAT_GAP, never on the first tap', () => {
    const s = new GoldSlip();
    expect(s.show(false, 10)).toBe(false);
    expect(s.show(true, 10.1)).toBe(true);
    expect(s.show(true, 10.1 + REPEAT_GAP / 2)).toBe(false);
    expect(s.show(true, 10.1 + REPEAT_GAP + 0.01)).toBe(true);
    s.destroy();
  });
});

describe('castle edge glow', () => {
  it('rises fast and dies away over EDGE_LIFE', () => {
    expect(edgeLook(0)).toBe(0);
    expect(edgeLook(0.08)).toBeCloseTo(1, 9);
    expect(edgeLook(EDGE_LIFE / 2)).toBeGreaterThan(0);
    expect(edgeLook(EDGE_LIFE / 2)).toBeLessThan(1);
    expect(edgeLook(EDGE_LIFE)).toBe(0);
    expect(edgeLook(-1)).toBe(0);
  });

  it('knows the field from the bars round it', () => {
    expect(onField(cam, 200, 400)).toBe(true);
    expect(onField(cam, 200, 30)).toBe(false); // under the top bar
    expect(onField(cam, 200, 800)).toBe(false); // under the bottom bar
    expect(onField(cam, -5, 400)).toBe(false);
    expect(onField(cam, -5, 400, -10)).toBe(true);
  });

  it('glows where the line to the castle leaves the field', () => {
    const top = edgePoint(cam, 195, -500);
    expect(top.y).toBeCloseTo(cam.hudTop, 9);
    expect(top.x).toBeCloseTo(195, 9);
    const right = edgePoint(cam, 5000, (cam.hudTop + cam.H - cam.hudBot) / 2);
    expect(right.x).toBeCloseTo(cam.W, 9);
    expect(right.a).toBeCloseTo(0, 9);
    const inset = edgePoint(cam, 5000, (cam.hudTop + cam.H - cam.hudBot) / 2, 22);
    expect(inset.x).toBeCloseTo(cam.W - 22, 9);
  });

  it('stays dark and silent for a castle in sight, and cues at most every CASTLE_CUE_GAP off it', () => {
    const e = new CastleEdge();
    expect(e.hit(flatCam, 200, 400, 0)).toBe(false);
    expect(e.hit(flatCam, 200, -400, 1)).toBe(true);
    expect(e.hit(flatCam, 200, -400, 1 + CASTLE_CUE_GAP / 2)).toBe(false);
    expect(e.hit(flatCam, 200, -400, 1 + CASTLE_CUE_GAP)).toBe(true);
    e.destroy();
  });
});
