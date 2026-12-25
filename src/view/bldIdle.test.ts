// The buildings' idle life (bldIdle.ts, D143): the flag's bend, the mesh it is drawn on, and the
// hops of a payout, a troop and a shot. What these hold: the cloth moves and nothing else does,
// a hop starts and ends at rest (a building never sits squashed), and the same moment always
// draws the same -- a paused game is the same moment over and over.

import { describe, expect, it, vi } from 'vitest';
import { Texture, TextureSource } from 'pixi.js';
import { FRAMES } from './atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { installCanvas } from '../test/canvasFakes';
import { FLAG, FlagPicture, FLAGS, flagDy, flagsOf, heldCrouch, HOP, kick, payHop, PUSH_S, RELAX_S, shotHop, trainHop } from './bldIdle';

installCanvas();
const frames = FRAMES as Record<string, { frame: { w: number; h: number } }>;
const BASE = FLAGS.base!;
const fl = BASE[0]!;
const mid = (fl.top + fl.bot) / 2;

describe("a building's flags", () => {
  it('are in the pictures they are measured off, margin and all, on both sides', () => {
    for (const [name, list] of Object.entries(FLAGS)) {
      for (const side of ['blue', 'red']) {
        const f = frames[`${name}_${side}`]?.frame;
        expect(f, `${name}_${side}`).toBeDefined();
        for (const b of list) {
          expect(b.pole).toBeLessThan(b.tip);
          expect(b.top).toBeLessThan(b.bot);
          expect(b.top - FLAG.margin).toBeGreaterThanOrEqual(0);
          expect(b.tip + FLAG.margin).toBeLessThanOrEqual(f!.w);
          // a flag flies over the top of its picture, never down by the door
          expect(b.bot + FLAG.margin).toBeLessThan(f!.h * 0.4);
        }
      }
    }
  });

  it('are found by the frame name, whichever side', () => {
    expect(flagsOf('base_blue')).toBe(BASE);
    expect(flagsOf('base_red')).toBe(BASE);
    expect(flagsOf('barracks3_red')).toHaveLength(2);
    expect(flagsOf('barracks1_blue')).toHaveLength(0);
    expect(flagsOf(undefined)).toHaveLength(0);
  });

  it('bend only the cloth: the pole and everything off the flag stay put', () => {
    for (let t = 0; t < 3; t += 0.13) {
      expect(flagDy(BASE, fl.pole, mid, t, 0)).toBe(0);
      expect(flagDy(BASE, fl.pole - 3, mid, t, 0)).toBe(0);
      expect(flagDy(BASE, fl.tip + FLAG.margin, mid, t, 0)).toBe(0);
      expect(flagDy(BASE, (fl.pole + fl.tip) / 2, fl.top - FLAG.margin, t, 0)).toBe(0);
      expect(flagDy(BASE, (fl.pole + fl.tip) / 2, fl.bot + FLAG.margin, t, 0)).toBe(0);
      expect(flagDy(BASE, 60, 200, t, 0)).toBe(0); // the castle's wall
    }
  });

  it('move the tip by at most a tenth or so of the flag, and do move it', () => {
    const lim = FLAG.amp * (fl.bot - fl.top) + 1e-9;
    let lo = 0, hi = 0;
    for (let t = 0; t < 10; t += 0.01) {
      const d = flagDy(BASE, fl.tip, mid, t, 0.3);
      expect(Math.abs(d)).toBeLessThanOrEqual(lim);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    expect(hi - lo).toBeGreaterThan(lim);
  });

  it('wave out of step from one building to the next', () => {
    expect(flagDy(BASE, fl.tip, mid, 1, 0)).not.toBeCloseTo(flagDy(BASE, fl.tip, mid, 1, 2.3), 2);
  });
});

describe('the flag mesh', () => {
  const tex = () => new Texture({ source: new TextureSource({ width: 210, height: 303 }), label: 'base_blue' });

  it('covers the whole picture with a few dozen vertices, not a pixel grid', () => {
    const pic = new FlagPicture(tex(), BASE);
    const pos = pic.geometry.positions, uv = pic.geometry.uvs;
    const n = pos.length / 2;
    expect(n).toBeLessThan(120);
    // bottom-centre on the origin, as artSprite's anchor (0.5, 1), and the whole frame in its uvs
    expect(Math.min(...pos.filter((_, i) => i % 2 === 0))).toBe(-105);
    expect(Math.max(...pos.filter((_, i) => i % 2 === 0))).toBe(105);
    expect(Math.min(...pos.filter((_, i) => i % 2 === 1))).toBe(-303);
    expect(Math.max(...pos.filter((_, i) => i % 2 === 1))).toBe(0);
    expect(Math.min(...uv)).toBe(0);
    expect(Math.max(...uv)).toBe(1);
  });

  it('bends with time, lies still with the decoration off, and writes nothing for a paused frame', () => {
    const pic = new FlagPicture(tex(), BASE);
    const rest = pic.geometry.positions.slice();
    const buf = pic.geometry.getBuffer('aPosition');
    const up = vi.spyOn(buf, 'update');
    pic.set(1.234, 0, true);
    const bent = pic.geometry.positions.slice();
    expect(bent).not.toEqual(rest);
    // x never moves, and the frame's corners never do
    for (let k = 0; k < bent.length; k += 2) expect(bent[k]).toBe(rest[k]);
    expect(up).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 20; i++) pic.set(1.234, 0, true); // paused: the same moment again
    expect(up).toHaveBeenCalledTimes(1);
    pic.set(1.3, 0, true);
    expect(up).toHaveBeenCalledTimes(2);
    pic.set(1.4, 0, false); // the battery saver
    expect(pic.geometry.positions).toEqual(rest);
    pic.set(1.5, 0, false);
    expect(up).toHaveBeenCalledTimes(3);
  });
});

describe('the hops', () => {
  it('start and end at rest', () => {
    for (const type of ['base', 'mine']) {
      expect(payHop(type, -0.1)).toBe(0);
      expect(payHop(type, 0)).toBe(0);
      expect(Math.abs(payHop(type, 0.6))).toBeLessThan(0.002);
      expect(payHop(type, 5)).toBe(0);
    }
    expect(Math.abs(shotHop(0))).toBe(0);
    expect(shotHop(1)).toBe(0);
    expect(kick(0.1, 1, 0.4, 0.1)).toBeGreaterThan(0);
  });

  it('go up for a payout and down for a shot, and the castle only nods', () => {
    expect(payHop('mine', 0.08)).toBeGreaterThan(0);
    expect(payHop('base', 0.08)).toBeGreaterThan(0);
    expect(payHop('base', 0.08)).toBeLessThan(payHop('mine', 0.08));
    expect(shotHop(0.06)).toBeLessThan(0);
    for (let t = 0; t < 1; t += 0.01) {
      expect(Math.abs(payHop('mine', t))).toBeLessThanOrEqual(HOP.mine);
      expect(Math.abs(payHop('base', t))).toBeLessThanOrEqual(HOP.base);
    }
  });

  it("let a barracks crouch into a troop and push it out with no jump in between", () => {
    expect(trainHop(null, null)).toBe(0);
    expect(trainHop(HOP.crouchS + 0.1, null)).toBe(0);
    expect(trainHop(HOP.crouchS, null)).toBeCloseTo(0, 9);
    expect(trainHop(0, null)).toBeCloseTo(-HOP.crouch, 9);
    // the troop leaves: the push starts where the crouch ended
    expect(trainHop(null, 0)).toBeCloseTo(trainHop(0, null), 9);
    expect(trainHop(null, 0.08)).toBeGreaterThan(0);
    // and is over before the next crouch could start (no troop trains in under a second)
    expect(Math.abs(trainHop(null, PUSH_S - 1e-6))).toBeLessThan(0.001);
    expect(trainHop(1, PUSH_S)).toBe(0);
    for (let t = 0; t < PUSH_S; t += 0.01) expect(Math.abs(trainHop(null, t))).toBeLessThan(HOP.push);
  });

  it('let a barracks whose troop waits at the cap stand back up slowly, and push from where it stands', () => {
    // the crouch it reached as the troop came due, held at first, gone after RELAX_S, never a jump
    expect(heldCrouch(0)).toBe(1);
    expect(heldCrouch(RELAX_S)).toBe(0);
    expect(heldCrouch(99)).toBe(0);
    let prev = trainHop(0, null) * heldCrouch(0);
    expect(prev).toBeCloseTo(-HOP.crouch, 9);
    for (let t = 1 / 60; t <= RELAX_S + 0.1; t += 1 / 60) {
      const h = trainHop(0, null) * heldCrouch(t);
      expect(Math.abs(h - prev)).toBeLessThan(HOP.crouch * 0.1);
      prev = h;
    }
    expect(Math.abs(prev)).toBe(0);
    // when the troop does leave, the push starts at the crouch still held: from rest after a long wait
    expect(trainHop(null, 0, 0)).toBeCloseTo(0, 9);
    expect(trainHop(null, 0, 0.5)).toBeCloseTo(-HOP.crouch * 0.5, 9);
    expect(trainHop(null, 0.08, 0)).toBeGreaterThan(0);
  });

  it('are the same for the same moment', () => {
    for (const t of [0.05, 0.11, 0.3]) {
      expect(payHop('mine', t)).toBe(payHop('mine', t));
      expect(trainHop(t, null)).toBe(trainHop(t, null));
    }
  });
});
