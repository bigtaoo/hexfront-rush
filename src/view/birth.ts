// How a troop comes into the world. The sim has it the instant it is trained, standing at its full
// size beside the barracks; the view used to draw exactly that, so troops popped out of nothing and
// then stood still until the next wave. Here the same moment is told in four beats:
//
//   1. gather   a warm light pools at the barracks door over the last BIRTH.glow seconds of training
//   2. toss     the light leaves as an orb, the pool fades
//   3. fly      the orb rides a short arc to where the sim put the troop, with its shadow under it
//   4. settle   the orb opens, a ring and a few sparks go out, and the piece sets into the board
//
// The sim is not touched for any of it (src/sim/** and the engine version carry the golden hashes,
// the campaign calibration and online determinism). So the troop is alive and can be shot while the
// orb is still in the air: the arc is kept to BIRTH_TOTAL = 0.55 s for that reason, and the hit
// flash and the health bar ride the orb rather than a piece nobody can see. Nothing here is unfair,
// it only looks as though the light took the arrow.
//
// The light is the warm gold of a lantern, not a cold beam: the whole cast is painted wood under one
// warm lamp (art/STYLE.md), and a blue-white glow would be the one science-fiction object on the table.

import { Container, Sprite, Texture } from 'pixi.js';
import { TICK_RATE, ticks } from '../sim/fixed';
import { UNITS } from '../sim/rules';
import type { Building, Unit } from '../sim/types';
import type { Frame } from './frame';
import { emitFx } from './fx';
import { Pen } from './pen';
import { ShapePool } from './shapePool';
import { COL, type Pt, teamSpark } from './viewConst';

export const BIRTH = {
  /** The gathering light shows over the last seconds of a barracks' training. */
  glow: 1.2,
  /** A troop with no barracks (a mystery tile's squad, a map event) is announced this long first. */
  sky: 0.3,
  /** The arc, from the barracks door to the ground. */
  fly: 0.42,
  /** The piece sets into the board: the one beat unitView.ts draws. */
  settle: 0.13,
};
export const BIRTH_TOTAL = BIRTH.fly + BIRTH.settle;
/** The three troops of a squad are staggered by this, so they do not land as one. */
const STAGGER = 0.08;
/** The longest a birth can run: the sky wait, the last troop's stagger, and the arc. */
export const BIRTH_MAX = BIRTH.sky + 2 * STAGGER + BIRTH_TOTAL + 0.01;
/** How high a troop with no barracks falls from, view units. */
const SKY_H = 1.2;
/** How high the arc goes over a troop's own height, view units. */
const ARC_H = 0.55, ARC_SIZE = 0.25;
/** How far up the barracks' facade its door is, view units: the orb leaves the doorway, not the
 *  building's foot, so the toss starts where a troop would actually walk out. */
const DOOR_H = 0.38;
/** A flying orb's shadow on the ground (its depth rides on the pen's alpha, by the orb's height). */
const ORB_SHADOW = '#3a2612';
/** The steps the orb's ring and the landing ring are drawn in, through their beat (each step one
 *  shared drawing, D189). */
const RING_N = 16;
/** A flying orb's shadow, at full size; shrunk and faded by its transform. */
const shadowShape = () => Pen.shared('birth|shadow', (p) => p.ellipse(0, 0, 0.22, 0.11, ORB_SHADOW));
/** The orb's gold core, at its size at take-off. */
const coreShape = () => Pen.shared('birth|core', (p) => p.circle(0, 0, 0.1, COL.coin));
/** A piece of the orb's trail: one unit long along x (stretched to the piece), as wide as the trail. */
const trailShape = () => Pen.shared('birth|trail', (p) => p.rect(0, -0.035, 1, 0.07, COL.coin));
/** A round end of the trail: a half disc bulging along +x, turned to face out of the trail. Half,
 *  not whole: a whole disc lay half over its piece, and the two faint fills over each other drew
 *  a darker bead at each end (D190). */
const trailEnd = () => Pen.shared('birth|trailEnd', (p) => p.pie(0, 0, 0.035, -Math.PI / 2, Math.PI / 2, COL.coin));
/** The team's ring round the orb, `k` RING_N steps into the flight (it widens as it comes). */
const orbRing = (team: number, k: number) =>
  Pen.shared(`birth|orb|${team}|${k}`, (p) => p.circle(0, 0, 0.2 * (1 + (0.4 * k) / RING_N), null, teamSpark(team), 0.07));
/** The team's ring the light opens into, `k` RING_N steps into the settle: wider and thinner. */
const openRing = (team: number, k: number) =>
  Pen.shared(`birth|open|${team}|${k}`, (p) => p.circle(0, 0, 0.12 + (0.3 * k) / RING_N, null, teamSpark(team), 0.05 * (1 - k / RING_N)));

/** At most this many births animate at once; past it a troop simply sets into the board where it
 *  stands. A wave of training rarely finishes together, so this is a ceiling, not a working number. */
export const MAX_LIVE = 12;

export type BirthPhase = 'wait' | 'fly' | 'settle' | 'done';
export interface BirthAt {
  phase: BirthPhase;
  /** 0..1 through the current beat. */
  t: number;
  /** Height along the arc, 0 at both ends — a piece may never land hanging in the air. */
  arc: number;
}

/** Where a birth `age` seconds old (`delay` of which is the wait before it starts) has got to. */
export function birthAt(age: number, delay = 0): BirthAt {
  const a = age - delay;
  if (a < 0) return { phase: 'wait', t: delay > 0 ? Math.max(0, 1 + a / delay) : 0, arc: 0 };
  if (a < BIRTH.fly) {
    const t = a / BIRTH.fly;
    return { phase: 'fly', t, arc: 4 * t * (1 - t) };
  }
  if (a < BIRTH_TOTAL) return { phase: 'settle', t: (a - BIRTH.fly) / BIRTH.settle, arc: 0 };
  return { phase: 'done', t: 1, arc: 0 };
}

/** One soft warm disc, stretched to whatever size a glow needs: a gradient survives any stretch
 *  (the same trick light.ts uses for the grain and the falloff). */
function glowTex(): Texture {
  const N = 128, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(253,224,71,0.55)');
  g.addColorStop(0.45, 'rgba(253,200,90,0.26)');
  g.addColorStop(1, 'rgba(253,190,96,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  return Texture.from(cv);
}

interface Live1 {
  /** Where the light comes from, view units. */
  x0: number;
  y0: number;
  /** The wait before the arc starts (0 out of a barracks). */
  delay: number;
  /** How high this one's arc goes. */
  h: number;
  landed: boolean;
  seen: number;
}

/** The lights of every birth on screen: the pools at the barracks doors and the orbs in the air. */
export class BirthFx {
  /** Below the sprites: the pool of light at a door, and the shadow running under an orb. */
  readonly under = new Container();
  /** Above the sprites: the orb, its trail, and the flash it opens into. */
  readonly root = new Container();
  /** Called the moment a troop reaches the board — when its orb lands, or at once for one past the
   *  ceiling, which never left the ground. The renderer spends its ring and sparks on it, and the
   *  app sounds the spawn cue, so the cue lands with the piece instead of with the sim's tick. */
  land: ((x: number, y: number, team: number, unit: string) => void) | null = null;
  /** The shadows on the ground, and the orbs, trails and rings in the air: shared drawings moved
   *  by their transforms (D189); two pens drawn afresh every frame rebuilt their geometry each
   *  frame a troop was born. */
  private ground = new ShapePool();
  private air = new ShapePool();
  /** A flying orb's trail, four points refilled for each orb. */
  private readonly trail = [0, 0, 0, 0, 0, 0, 0, 0];
  private live = new Map<number, Live1>();
  /** Troops past the ceiling, which are announced without animating: ids only, so each is announced
   *  once. It only fills during a flood of births and goes with the match (`reset`). */
  private shown = new Set<number>();
  private pools: Sprite[][] = [[], []];
  private used = [0, 0];
  private n = 0;
  /** This frame's seconds (0 while paused), for what is shed per second rather than per frame. */
  private dt = 0;
  /** The glow's disc, drawn once and shared by every glow. */
  private static glow: Texture | null = null;

  constructor() {
    this.under.addChild(this.ground.root);
    this.root.addChild(this.air.root);
  }

  /** Clears last frame's drawing and retires the sprites it no longer needs. */
  begin(dt: number): void {
    this.n++;
    this.dt = dt;
    this.ground.begin();
    this.air.begin();
    this.used[0] = this.used[1] = 0;
    const old = this.n - 1;
    this.live.forEach((b, id, all) => {
      if (b.seen < old) all.delete(id);
    });
  }

  /** After the frame's births: what it did not draw is faded out. Faded, not hidden -- hiding and
   *  showing again changes the board's draw list, which Pixi then rebuilds whole (D189). */
  end(): void {
    this.ground.end();
    this.air.end();
    for (let L = 0; L < 2; L++) {
      const pool = this.pools[L]!;
      for (let i = this.used[L]!; i < pool.length; i++) pool[i]!.alpha = 0;
    }
  }

  /** The light pooling at a barracks that is about to finish a troop. `v` is its foot. */
  gather(b: Building, v: Pt, f: Frame): void {
    if (b.type !== 'barracks' || !b.unit) return;
    const lead = ticks(BIRTH.glow);
    if (b.spawnT <= 0 || b.spawnT > lead || UNITS[b.unit].spawn <= lead) return;
    const k = 1 - b.spawnT / lead;
    // it widens and brightens as the troop comes on, then draws itself in over the last breath
    const near = Math.max(0, (k - 0.875) / 0.125);
    let r = 0.25 + 0.3 * k, a = 0.85 * k;
    r += (0.3 - r) * near;
    a += (1 - a) * near;
    this.glow(0, v.x, v.y, r, a * (0.92 + 0.08 * Math.sin(f.time * Math.PI * 3.2)));
    // embers drawn in at the door, faster as the troop comes on
    if (Math.random() < f.dt * (4 + 14 * k)) emitFx('gather', v.x, v.y - DOOR_H, { team: b.team });
  }

  /** Draws the birth of `u`, `age` seconds old, whose sim position this frame is `p`, out of the
   *  door at `door` (its barracks' foot on the board, or null if it has none or it has been
   *  destroyed since).
   *  Returns the age to draw the piece itself at: below zero while the light is still in the air
   *  (the sprite layer hides the piece), otherwise the seconds since it landed. */
  step(u: Unit, age: number, p: Pt, door: Pt | null = null): number {
    let b = this.live.get(u.id);
    if (!b) {
      // a troop that already set into the board is never pulled back into the air: without this a
      // birth that missed the ceiling would animate the moment a slot freed, and the piece would
      // vanish into an orb a breath after the player saw it stand there
      if (this.shown.has(u.id)) return age;
      // past the ceiling it simply appears where it stands, as it always did — and because it is
      // already on the board, that is the moment it has arrived
      if (this.live.size >= MAX_LIVE) {
        this.shown.add(u.id);
        this.land?.(p.x, p.y, u.team, u.type);
        landFx(u, p);
        return age;
      }
      b = this.born(u, p, door);
      this.live.set(u.id, b);
    }
    b.seen = this.n;
    const st = birthAt(age, b.delay);
    if (st.phase === 'done') {
      this.live.delete(u.id);
      return age - b.delay - BIRTH.fly;
    }
    if (st.phase === 'wait') {
      // nothing to throw it yet: the ground where it will land says it is coming
      this.glow(0, p.x, p.y, 0.2 + 0.2 * st.t, 0.75 * st.t);
      return -1;
    }
    if (st.phase === 'settle') {
      if (!b.landed) {
        b.landed = true;
        this.land?.(p.x, p.y, u.team, u.type);
        landFx(u, p);
      }
      // the light opens and goes; the piece inside it is drawn by unitView
      const o = 1 - st.t;
      this.glow(1, p.x, p.y - 0.3, 0.3 * (1.4 + 0.8 * st.t), o * 0.9);
      this.air.take(openRing(u.team, Math.min(RING_N, Math.round(st.t * RING_N))), p.x, p.y - 0.3);
      return age - b.delay - BIRTH.fly;
    }
    const x = b.x0 + (p.x - b.x0) * st.t, y = b.y0 + (p.y - b.y0) * st.t - b.h * st.arc;
    // the shadow stays on the ground and shrinks with the height: the board's way of saying "up"
    const sh = 1 - 0.45 * st.arc;
    this.ground.take(shadowShape(), b.x0 + (p.x - b.x0) * st.t, b.y0 + (p.y - b.y0) * st.t, 0, sh, sh, 0.2 * sh);
    // a short trail of where the orb just was
    const air = this.air;
    const tr = this.trail;
    for (let i = 3, k = 0; i >= 0; i--, k += 2) {
      const tt = Math.max(0, st.t - i * 0.05);
      tr[k] = b.x0 + (p.x - b.x0) * tt;
      tr[k + 1] = b.y0 + (p.y - b.y0) * tt - b.h * 4 * tt * (1 - tt);
    }
    // three pieces stretched and turned between the points, and the two round ends facing out (the
    // pieces meet end to end on an arc this gentle, with no overlap to show)
    let tail = 0, head = 0;
    for (let k = 0; k < 6; k += 2) {
      const dx = tr[k + 2]! - tr[k]!, dy = tr[k + 3]! - tr[k + 1]!, a = Math.atan2(dy, dx);
      if (k === 0) tail = a;
      head = a;
      air.take(trailShape(), tr[k]!, tr[k + 1]!, a, Math.hypot(dx, dy), 1, 0.25);
    }
    air.take(trailEnd(), tr[0]!, tr[1]!, tail + Math.PI, 1, 1, 0.25);
    air.take(trailEnd(), tr[6]!, tr[7]!, head, 1, 1, 0.25);
    const g = 1 + 0.4 * st.t;
    this.glow(1, x, y, 0.3 * g, Math.min(1, st.t * 6));
    air.take(orbRing(u.team, Math.min(RING_N, Math.round(st.t * RING_N))), x, y);
    air.take(coreShape(), x, y, 0, g);
    // sparks shed along the flight (the drawn trail above is the orb's smear; these drift and die):
    // per second, not per frame -- a paused game sheds none, a 144 Hz screen no more than a 60 Hz one
    if (Math.random() < this.dt * 36) emitFx('trail', x, y, { team: u.team });
    return -1;
  }

  reset(): void {
    this.live.clear();
    this.shown.clear();
    this.ground.clear();
    this.air.clear();
    for (const pool of this.pools) for (const s of pool) s.alpha = 0;
    this.used[0] = this.used[1] = 0;
  }

  destroy(): void {
    this.under.destroy({ children: true });
    this.root.destroy({ children: true });
  }

  /** Where this troop's light comes from: its barracks' door, or the sky if it has no barracks.
   *
   *  The door matters. This used to start the orb at `p` -- the troop's own position -- which makes
   *  x0 === p.x and y0 === p.y, so the "arc" collapsed to a 0.55 s vertical bob on the spot the
   *  piece was about to stand on, with nothing to say it had come out of anywhere. With the door as
   *  the origin the orb crosses the ground between the doorway and the piece, which is the whole
   *  point of the beat. `p` is read fresh every frame; a trained troop used to march off at once
   *  (D148), so the orb chased a target walking away and landed half a tile on. Since D180 it is
   *  trained onto the centre of a free tile beside the barracks and stands there for LAND_HOLD
   *  (sim/rules.ts), so the orb comes down on that centre. */
  private born(u: Unit, p: Pt, door: Pt | null): Live1 {
    const h = ARC_H + ARC_SIZE * (UNITS[u.type].size / 1000);
    if (u.bar) {
      if (door) return { x0: door.x, y0: door.y - DOOR_H, delay: 0, h, landed: false, seen: this.n };
      // its barracks went down between the sim's tick and this frame: no door to leave, so it
      // rises out of its own ground rather than flying in from a building that is not there
      return { x0: p.x, y0: p.y, delay: 0, h, landed: false, seen: this.n };
    }
    // a mystery tile's squad was never trained: it falls out of the sky, the three of them in turn
    return { x0: p.x, y0: p.y - SKY_H, delay: BIRTH.sky + (u.id % 3) * STAGGER, h: 0.12, landed: false, seen: this.n };
  }

  private glow(layer: 0 | 1, x: number, y: number, r: number, a: number): void {
    const pool = this.pools[layer]!, i = this.used[layer]!++;
    let s = pool[i];
    if (!s) {
      s = new Sprite((BirthFx.glow ??= glowTex()));
      s.anchor.set(0.5);
      s.blendMode = 'add';
      pool.push(s);
      (layer ? this.root : this.under).addChildAt(s, 0);
    }
    s.position.set(x, y);
    s.width = s.height = r * 4;
    s.alpha = Math.max(0, Math.min(1, a));
  }
}

/** The dust, ring and sparks of a troop reaching the board: a colossus lands harder than a militia
 *  (scaled by its footprint), and the drake, which comes down on its wings, flattens a wider ring. */
function landFx(u: Unit, p: Pt): void {
  const size = UNITS[u.type].size / 1000;
  const scale = Math.max(0.85, Math.min(1.9, 0.85 + (size - 300 / 1000) * 3.6));
  emitFx('land', p.x, p.y, { team: u.team, scale });
  if (u.type === 'drake') emitFx('landWind', p.x, p.y);
}

/** Seconds since a unit was born, as the view counts them. */
export const unitAge = (tick: number, bornT: number, alpha: number): number => (tick - bornT + alpha) / TICK_RATE;
