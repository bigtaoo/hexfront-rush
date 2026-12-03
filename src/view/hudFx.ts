// The top bar's layout and its motion, as plain functions of numbers (hudTop.ts draws with them).
// Kept apart from the drawing so they can be tested headless: where each part sits on a screen of
// a given width and rail height, and how each effect moves over time.
//
// EVERY EFFECT HERE IS A FUNCTION OF TIME, NOT OF FRAMES (fxPause.test.ts): the countdown's beat and
// the last minute's flash are read straight off the sim clock, so a paused match holds them still; the
// badge pops, the tug bar's glide and the sparks age by the frame's dt, which is 0 while paused,
// so nothing piles up behind a pause and a 144 Hz screen does what a 60 Hz one does.

import { TICK_RATE } from '../sim/fixed';
import { clamp01, easeInQuad, easeOutCubic, easeOutQuad } from './ease';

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
  /** The clock plaque's slot (inside its wooden frame), centred. Its width is the most it may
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
 *  badges: the plaque (the time left, the one loud thing) over the tug bar. */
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

/** The match clock, read off the sim at `t` ticks of play (fractional: the view is drawn between
 *  two ticks, renderer alpha) against a limit of `limit` ticks: `left` seconds of play left, `s`
 *  the whole seconds the clock shows (rounded up, so it reads 0:00 only when time is up), `since`
 *  seconds since that last changed, and `sinceLast` seconds since the last minute began (Infinity
 *  before it). */
export interface TimeClock {
  left: number;
  s: number;
  since: number;
  sinceLast: number;
}
/** The last minute: the clock goes gold and the plaque lights once as it begins. */
export const LAST_S = 60;
export function timeClock(t: number, limit: number): TimeClock {
  const left = Math.max(0, limit - Math.max(0, t)) / TICK_RATE;
  const s = Math.max(0, Math.ceil(left - 1e-9));
  return { left, s, since: s - left, sinceLast: left <= LAST_S && limit / TICK_RATE > LAST_S ? LAST_S - left : Infinity };
}
/** "m:ss". */
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The clock's last seconds: the number and the plaque's rim strike on each whole second. */
export const HOT_SECONDS = 10;
/** 0..1: how hard the clock is striking now. 1 the instant a hot second begins, gone in about a
 *  third of a second, so the last ten read as ten beats and not as one long glow. */
export function beat(c: TimeClock): number {
  return c.s >= 1 && c.s <= HOT_SECONDS ? Math.exp(-c.since * 9) : 0;
}

/** The clock's last whole seconds that each sound a beep, as the count to the fight does. */
export const COUNT_S = 5;
/** The clock's own sound (events.ts plays it): how loud a beep the tick with `left` ticks to go
 *  sounds, 0 for none. One as the last minute begins, with the plaque's light (lastFlash), and one
 *  on each of the last COUNT_S seconds: the clock is the one end the player can see coming, and on
 *  a busy board its pulse alone goes unseen. On the tick a whole second begins, the frame the
 *  number changes; quieter than the count to the fight. Nothing on the bell: the result's sting
 *  plays there. */
export function clockCue(left: number, rate = TICK_RATE): number {
  if (left <= 0 || left % rate !== 0) return 0;
  const s = left / rate;
  return s === LAST_S || s <= COUNT_S ? 0.6 : 0;
}

/** How long the light of the last minute beginning lasts, seconds. */
export const FLASH_S = 0.55;
/** 0..1: the light on the plaque and the bar the moment the last minute begins. */
export function lastFlash(c: TimeClock): number {
  if (!(c.sinceLast < FLASH_S)) return 0;
  const u = 1 - c.sinceLast / FLASH_S;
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

// ---- ui-fix B: the bottom bar's motion, and the first-match labels. All of it eased (ease.ts) and
// aged by the frame's dt; with reduced motion on (motion.ts) a number jumps to its value and nothing
// pops, while the fades, which carry the meaning, stay.

/** How long a number takes to roll to a new value, seconds: the gold. */
export const ROLL_S = 0.25;
/** A value easing to its target over `dur` seconds (easeOutCubic): a number counting up or down
 *  to what it now is, a bar filling. A target set while it is still rolling starts a new roll from
 *  where it is drawn, so it never jumps backwards. */
export class Roll {
  /** The value as drawn. */
  v = 0;
  private from = 0;
  private to = 0;
  private t = 1;
  private live = false;
  constructor(private dur = ROLL_S) {}
  /** The value now true. `snap` (a new match, reduced motion, a fresh quest) lands on it at once. */
  set(target: number, snap = false): void {
    if (!this.live || snap) {
      this.live = true;
      this.from = this.to = this.v = target;
      this.t = 1;
      return;
    }
    if (target === this.to) return;
    this.from = this.v;
    this.to = target;
    this.t = 0;
  }
  tick(dt: number): number {
    if (this.t < 1 && dt > 0) {
      this.t = Math.min(1, this.t + dt / this.dur);
      this.v = this.t >= 1 ? this.to : this.from + (this.to - this.from) * easeOutCubic(this.t);
    }
    return this.v;
  }
  /** Still on its way. */
  get moving(): boolean {
    return this.t < 1;
  }
  get target(): number {
    return this.to;
  }
}

/** How long the quest's finished light lasts, seconds; it fades out over all of it. */
export const QUEST_FLASH_S = 1.2;
/** 0..1: the quest sign's green light `age` seconds after the quest was finished. */
export function questFlash(age: number): number {
  if (!(age >= 0) || age >= QUEST_FLASH_S) return 0;
  return 1 - easeInQuad(age / QUEST_FLASH_S);
}
/** How long the red rim round the gold lasts when a buy is refused (events.ts sets ui.goldFlash). */
export const GOLD_RIM_S = 0.6;
/** 0..1: that rim, fading out over its time instead of switching off. */
export const goldRim = (left: number): number => (left > 0 ? easeOutQuad(clamp01(left / GOLD_RIM_S)) : 0);

/** The first match's labels under the top bar ("Troops", "Land"): how long they are up, seconds of
 *  play, and their fade in and out. */
export const INTRO_S = 6, INTRO_IN = 0.35, INTRO_OUT = 0.6;
/** 0..1: a first-match label's strength `age` seconds into play. */
export function introAlpha(age: number): number {
  if (!(age > 0) || age >= INTRO_S) return 0;
  return Math.min(easeOutQuad(age / INTRO_IN), easeOutQuad((INTRO_S - age) / INTRO_OUT));
}
