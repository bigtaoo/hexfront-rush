// The top bar's layout and its motion, as plain functions of numbers (hudTop.ts draws with them).
// Kept apart from the drawing so they can be tested headless: where each part sits on a screen of
// a given width and rail height, and how each effect moves over time.
//
// EVERY EFFECT HERE IS A FUNCTION OF TIME, NOT OF FRAMES (fxPause.test.ts): the countdown's beat and
// the wave flash are read straight off the sim clock, so a paused match holds them still; the
// badge pops, the tug bar's glide and the sparks age by the frame's dt, which is 0 while paused,
// so nothing piles up behind a pause and a 144 Hz screen does what a 60 Hz one does.

import { TICK_RATE } from '../sim/fixed';

/** A rectangle, screen px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TopLayout {
  /** The two army badges: radius, the centres' x (own side left), and their shared centre y. */
  r: number;
  la: number;
  ra: number;
  by: number;
  /** The countdown plaque's slot (inside its wooden frame), centred. Its width is the most it may
   *  take; the drawing shrinks it to what it holds. */
  plaque: Box;
  /** The tug bar's slot. */
  bar: Box;
}

/** The tug bar is never wider than this (px): across a monitor it was a metre-long strip. */
export const TUG_MAX = 620;
/** The plaque's wooden frame, px round its slot. */
export const PLAQUE_BEZEL = 2;
/** The bar's groove: a dark rim this wide round its slot. */
export const BAR_RIM = 2;
/** The rail's own lit lip and dark rim along its bottom edge (hud.ts rail): nothing hangs into it. */
const RAIL_EDGE = 5;

/** A badge's radius in a rail of this height. 0.32 of it flat fitted a 58 px rail; in a slimmer one
 *  (camera.ts) the badge's ring, and the gold cap ring outside that, climbed off the top of the
 *  screen. The second term keeps the whole thing inside. */
export const badgeR = (top: number): number => Math.max(4, Math.min(top * 0.32, top * 0.42 - 6.5));

/** Where the top bar's parts sit on a screen W wide under a rail `top` tall. Two rows between the
 *  badges: the plaque (the one loud thing, when the next wave comes) over the tug bar. */
export function topLayout(W: number, top: number): TopLayout {
  const r = badgeR(top);
  const pad = 10, gap = 10;
  const bw = Math.max(40, Math.min(TUG_MAX, W - 2 * (pad + r * 2 + gap)));
  const bx = (W - bw) / 2;
  // the bar sits low and as thick as the rail allows above its own bottom edge: its numbers are
  // the tiles each side holds, and at a fifth of the rail they were 8 px tall
  const barY = top * 0.58;
  const barH = Math.max(4, top - RAIL_EDGE - BAR_RIM - 1 - barY);
  const plaqueY = Math.max(PLAQUE_BEZEL + 1, top * 0.07);
  const plaqueH = Math.max(6, barY - BAR_RIM - PLAQUE_BEZEL - 2 - plaqueY);
  return {
    r,
    la: bx - gap - r,
    ra: bx + bw + gap + r,
    by: top * 0.45,
    plaque: { x: bx, y: plaqueY, w: bw, h: plaqueH },
    bar: { x: bx, y: barY, w: bw, h: barH },
  };
}

/** The wave clock, read off the sim at `t` ticks of play (fractional: the view is drawn between two
 *  ticks, renderer alpha): `left` seconds to the next wave, `n` what the countdown says, `since`
 *  seconds since it last changed, and `sinceWave` seconds since a wave went out (Infinity before
 *  the first one: the match does not open with a wave). */
export interface WaveClock {
  left: number;
  n: number;
  since: number;
  sinceWave: number;
}
export function waveClock(t: number, waveTicks: number): WaveClock {
  t = Math.max(0, t);
  const into = t % waveTicks;
  const left = (waveTicks - into) / TICK_RATE;
  const n = Math.max(1, Math.ceil(left - 1e-9));
  return { left, n, since: n - left, sinceWave: t >= waveTicks ? into / TICK_RATE : Infinity };
}

/** The countdown's last seconds: the number and the plaque's rim strike on each whole second. */
export const HOT_SECONDS = 3;
/** 0..1: how hard the countdown is striking now. 1 the instant a hot second begins, gone in about
 *  a third of a second, so the last three read as three beats and not as one long glow. */
export function beat(c: WaveClock): number {
  return c.n <= HOT_SECONDS ? Math.exp(-c.since * 9) : 0;
}

/** How long the light of a wave going out lasts, seconds. */
export const FLASH_S = 0.55;
/** 0..1: the light on the plaque and the bar the moment a wave goes out. */
export function waveFlash(c: WaveClock): number {
  if (!(c.sinceWave < FLASH_S)) return 0;
  const u = 1 - c.sinceWave / FLASH_S;
  return u * u;
}

/** How long a badge or a number pops, seconds. */
export const POP_S = 0.34;
/** A pop's scale `age` seconds after it was set off: up and back with a little give, then 1.
 *  `amp` is the most it grows (a negative one dips: a side that lost troops). */
export function popScale(age: number, amp: number): number {
  if (!(age >= 0) || age >= POP_S) return 1;
  const u = age / POP_S;
  return 1 + amp * 1.7 * Math.sin(Math.PI * u) * (1 - u);
}

/** A value gliding toward its target: covers about 90% of the way in 1/rate*2.3 seconds whatever
 *  the frame rate, and lands exactly once it is within a hair. */
export function glide(cur: number, target: number, dt: number, rate: number): number {
  if (dt <= 0) return cur;
  const next = target + (cur - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < 1e-4 ? target : next;
}

/** A spark thrown off where the two sides of the tug bar meet. */
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}
/** The most sparks alive at once. */
export const SPARK_CAP = 14;
/** Sparks a second at full push (the split moving at a tenth of the bar a second). */
export const SPARK_RATE = 26;

/** The sparks off the split: thrown while it moves, toward the side giving ground, by quality
 *  (`mul` 0 throws none). Aged by dt, so a paused game neither throws nor ages any. */
export class Sparks {
  readonly list: Spark[] = [];
  private owed = 0;
  constructor(private rand: () => number = Math.random) {}

  /** `push`: how fast the split moves, bar widths a second (+ toward the rival's end). */
  update(dt: number, x: number, y: number, h: number, push: number, mul: number): void {
    if (dt <= 0) return;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        this.list.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 60 * dt;
      s.vx *= Math.exp(-3 * dt);
    }
    const k = Math.min(1, Math.abs(push) * 10);
    this.owed += k * SPARK_RATE * mul * dt;
    if (k === 0 || mul <= 0) this.owed = 0;
    const dir = Math.sign(push) || 1;
    while (this.owed >= 1) {
      this.owed -= 1;
      if (this.list.length >= SPARK_CAP) continue;
      const R = this.rand;
      this.list.push({
        x: x + (R() - 0.5) * h * 0.5,
        y: y + (R() - 0.5) * h * 0.8,
        vx: dir * (20 + R() * 45),
        vy: -(25 + R() * 40),
        age: 0,
        life: 0.25 + R() * 0.25,
      });
    }
  }
  clear(): void {
    this.list.length = 0;
    this.owed = 0;
  }
}
