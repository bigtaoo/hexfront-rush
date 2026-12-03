import { afterEach, describe, expect, it } from 'vitest';
import { installCanvas } from '../test/canvasFakes';
import {
  CASTLE_CUE_GAP,
  EDGE_LIFE,
  edgeLook,
  edgePoint,
  edgeRelit,
  GOLD_SHAKE,
  goldShakePx,
  onField,
  REPEAT_GAP,
  SLIP_LIFE,
  SLIP_PEAK,
  slipLook,
  slipShift,
  slipTip,
} from './alerts';
import type { Camera } from './camera';
import { CastleEdge } from './castleEdge';
import { GoldSlip } from './goldSlip';
import { motion } from './motion';

// The two screen-space warnings (alerts.ts, goldSlip.ts, castleEdge.ts): the 金币不足 slip on the
// gold pill and the red edge glow when the castle is hit off screen.

installCanvas();
afterEach(() => motion.setPref(false));

const cam = { W: 390, H: 844, hudTop: 60, hudBot: 120, scale: 50 };
/** A camera whose view units are screen pixels. */
const flatCam = { ...cam, worldToScreen: (x: number, y: number) => ({ x, y }) } as unknown as Camera;

describe('gold slip', () => {
  it('keeps its body over its tail, sliding it on screen only as far as the tail stays under it', () => {
    // room on both sides: the body is centred on the tail
    expect(slipShift(195, 80, 390, 60)).toBe(0);
    // a pill moved left of the buttons on a 360 px phone: the body slides right to stay on screen
    const dx = slipShift(70, 80, 360, 60);
    expect(dx).toBe(8 + 80 - 70);
    expect(70 + dx - 80).toBe(8);
    // never past where the tail leaves the body's straight edge
    expect(slipShift(20, 80, 360, 30)).toBe(30);
    expect(slipShift(350, 80, 360, 30)).toBe(-30);
    // a body wider than the screen: centred on it as far as the tail allows
    expect(slipShift(180, 200, 360, 100)).toBe(0);
  });

  it('shakes with the pill: full at the start, settling to nothing, none with reduced motion', () => {
    expect(Math.abs(goldShakePx(GOLD_SHAKE))).toBeCloseTo(Math.abs(Math.sin(GOLD_SHAKE * 60) * 22 * GOLD_SHAKE), 9);
    expect(goldShakePx(0)).toBe(0);
    expect(goldShakePx(-1)).toBe(0);
    let peak = 0;
    for (let s = 0.01; s < GOLD_SHAKE / 3; s += 0.001) peak = Math.max(peak, Math.abs(goldShakePx(s)));
    expect(peak).toBeLessThan(2); // the last third barely moves
    motion.setPref(true);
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
    expect(peak).toBeLessThanOrEqual(SLIP_PEAK); // the room slipTip keeps is enough
    for (let t = 0; t < SLIP_LIFE; t += 0.05) expect(slipLook(t, true).scale).toBe(1);
  });

  it('stands on the pill with its tail, or just above the hint slip when it would touch it', () => {
    expect(slipTip(700, 30, 8, null)).toEqual({ y: 699, tail: true });
    // a hint well above the slip's top (699 - 8 - 30 = 661): untouched
    expect(slipTip(700, 30, 8, { top: 600, bottom: 650 })).toEqual({ y: 699, tail: true });
    // a two-line hint whose bottom reaches under the slip's top: the slip goes above it, no tail
    const over = slipTip(700, 30, 8, { top: 620, bottom: 670 });
    expect(over).toEqual({ y: 616, tail: false });
    expect(over.y - 30).toBeLessThan(620); // its body ends above the hint's top
    // a hint below the pill (not the case on screen, but harmless): untouched
    expect(slipTip(700, 30, 8, { top: 720, bottom: 760 })).toEqual({ y: 699, tail: true });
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

  it('stays lit through a siege: a hit on a lit glow takes it to full, never back to dark', () => {
    expect(edgeRelit(EDGE_LIFE)).toBe(0); // dark: it rises again
    expect(edgeRelit(0.03)).toBe(0.03); // still rising: it keeps rising
    expect(edgeLook(edgeRelit(0.5))).toBeCloseTo(1, 9); // fading: straight back to full
    for (let t = 0; t < EDGE_LIFE; t += 0.05) expect(edgeLook(edgeRelit(t))).toBeGreaterThanOrEqual(edgeLook(t));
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
