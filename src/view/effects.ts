// What flies and fades over the field: projectiles (from the sim, interpolated), particle bursts
// and shock rings (fed by sim events), the white hex that marks a tapped tile, and rising labels.
// Effects use Math.random freely: they live in the view and never reach the sim.

import { Container, Text } from 'pixi.js';
import type { Engine } from '../sim/engine';
import { PROJ, TEAM_BLUE, type Missile } from '../sim/rules';
import type { Projectile } from '../sim/types';
import type { Camera } from './camera';
import { inView, type Frame } from './frame';
import { Num, NUM_TEXT } from './digits';
import { easeOutCubic, easeOutQuad, easeInQuad } from './ease';
import { AGE_PRI, textW, type LiveBox } from './floatLayout';
import { emitFx, fxMul, FxLayer } from './fx';
import { reduceMotion } from './motion';
import type { FxName } from './fxPresets';
import { label, liveGraphics, setLabel } from './pen';
import { COL } from './viewConst';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  size: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  color: string;
  t: number;
  life: number;
}
interface Floater {
  x: number;
  /** Where it was put, and where it is now (it rises from y0). */
  y0: number;
  y: number;
  /** How much it matters to the layout (floatLayout.ts). */
  pri: number;
  text: string;
  color: string;
  t: number;
  life: number;
  /** Seconds left of a hurried exit, or null while the label is living its full life. */
  rush: number | null;
  view: Text | Num | null;
}

/** The most labels the field carries at once. A big fight put six numbers and words over the board
 *  at the same time, none of them readable; past this the OLDEST is hurried off rather than the
 *  newest refused, because whatever just happened is always the more interesting of the two. */
const MAX_FLOATERS = 5;
/** How long a hurried label takes to leave (s): long enough to be a fade and not a blink. */
const RUSH = 0.22;
/** A label's life (s), how far it rises over it and the size of its words (view units). */
const FLOAT_LIFE = 1.1, FLOAT_RISE = 0.85;
export const FLOAT_FONT = 0.42;
/** The box a label takes, view units, for the layout: its words' height with the stroke. */
export const floatBox = (text: string): { w: number; h: number } => ({ w: textW(text, FLOAT_FONT) + 0.08, h: FLOAT_FONT * 1.2 });
/** A label's opacity `t` s into a life of `life` s, `rush` s into a hurried exit of RUSH (or not
 *  hurried, null): full for the first half, then out on easeIn; a hurried one goes on easeOut. */
export function floaterAlpha(t: number, life: number, rush: number | null): number {
  const k = 1 - easeInQuad((t - life / 2) / (life / 2));
  return rush === null ? k : k * easeOutQuad(rush / RUSH);
}

/** Trail pieces per second of flight, by projectile kind, before the quality level's multiplier.
 *  A wooden arrow and a sling stone give off nothing; a bolt leaves a faint wake. (D138) */
const TRAIL: Partial<Record<Missile, { fx: FxName; rate: number }>> = {
  fire: { fx: 'trailFire', rate: 45 },
  orb: { fx: 'trailOrb', rate: 35 },
  bolt: { fx: 'trailBolt', rate: 30 },
  tower: { fx: 'trailBolt', rate: 30 },
};
/** The flash as a shot leaves, by projectile kind. */
const MUZZLE: Partial<Record<Missile, FxName>> = { bolt: 'muzzle', tower: 'muzzle', fire: 'muzzleFire', orb: 'muzzleOrb' };

/** Mark everything over `max` for a quick exit, oldest first. Exported for its test. */
export function hurryOldest(list: { rush: number | null }[], max = MAX_FLOATERS, rush = RUSH): void {
  for (let i = 0; i < list.length - max; i++) {
    const e = list[i]!;
    if (e.rush === null) e.rush = rush;
  }
}

/** Drop the finished entries in place. `filter` built a new array every frame, as long as
 *  everything on screen; these run over every particle of every burst. */
function prune<T>(arr: T[], done: (e: T) => boolean): void {
  let n = 0;
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i]!;
    if (!done(e)) arr[n++] = e;
  }
  arr.length = n;
}
const expired = (e: { t: number; life: number }): boolean => e.t >= e.life;
const floaterDone = (fl: Floater): boolean => {
  if (fl.t < fl.life && !(fl.rush !== null && fl.rush <= 0)) return false;
  fl.view?.destroy();
  return true;
};

/** How high (world fixed point) a projectile is at `alpha` between its last tick and this one. The
 *  sim flies it in a straight line from launchDy over the shooter to aimDy over the target, so the
 *  height goes from one to the other with the share of the way flown. That share comes from its age
 *  (life counts down from PROJ.life, one step of `speed` a tick) and what is left to the target, so
 *  nothing has to be remembered and a replay sought into the middle of a volley gets it right too.
 *  Only the red side draws with it (Camera.lift). */
export function flightHeight(pr: Projectile, alpha: number): number {
  const gone = flown(pr, alpha);
  const x = pr.px + (pr.x - pr.px) * alpha, y = pr.py + (pr.y - pr.py) * alpha;
  const left = Math.hypot(pr.tx - x, pr.ty - y);
  const f = gone + left > 0 ? gone / (gone + left) : 1;
  return PROJ.launchDy + (PROJ.aimDy - PROJ.launchDy) * f;
}

/** World distance a projectile has flown at `alpha`: the sim moves it one `speed` step in the tick
 *  it is fired (updateProjectiles runs after whatever shot it), so the first state drawn is
 *  already one step out and life is one down. */
function flown(pr: Projectile, alpha: number): number {
  return Math.max(0, (PROJ.life - pr.life - 1 + alpha) * pr.speed);
}

/** Where (world fixed point, at launchDy) a projectile left its shooter: backed off from where it
 *  is drawn along its last step by the distance flown. Its muzzle flash goes there, at the weapon,
 *  not where the shot already is when it is first drawn (up to two steps out, about a hex for a
 *  bolt). Over a step or two a homing shot's path is straight enough for this. */
export function launchPoint(pr: Projectile, alpha: number): { x: number; y: number } {
  const x = pr.px + (pr.x - pr.px) * alpha, y = pr.py + (pr.y - pr.py) * alpha;
  const dx = pr.x - pr.px, dy = pr.y - pr.py;
  const d = Math.hypot(dx, dy);
  if (!d) return { x, y };
  const gone = flown(pr, alpha);
  return { x: x - (dx / d) * gone, y: y - (dy / d) * gone };
}

export class EffectLayer {
  /** Above the sprites: projectiles, particles, rings, floaters. */
  readonly root = new Container();
  /** Below the sprites: the tapped-tile marker. */
  readonly under = new Container();
  private fx = liveGraphics();
  private mark = liveGraphics();
  private labels = new Container();
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private floaters: Floater[] = [];
  private marker: { x: number; y: number; t: number } | null = null;
  /** The picture particles (fx.ts): dust, light, smoke, leaves. */
  readonly pics = new FxLayer();
  /** Where each projectile was drawn last frame (its trail is laid along the stretch since), and
   *  so whether it is new: a shot seen for the first time gets its muzzle flash. */
  private seen = new WeakMap<Projectile, { x: number; y: number; acc: number }>();

  constructor() {
    this.root.addChild(this.pics.air, this.fx.g, this.pics.glow, this.labels);
    this.under.addChild(this.pics.ground, this.mark.g);
  }

  reset(): void {
    this.parts = [];
    this.rings = [];
    for (const f of this.floaters) f.view?.destroy();
    this.floaters = [];
    this.marker = null;
    this.mark.p.clear();
    this.fx.p.clear();
    this.pics.reset();
    // where each shot was last drawn is in the old view: a seat change would trail it across the board
    this.seen = new WeakMap();
  }

  /** `n` flat dots, scaled by the quality level like every picture effect. */
  burst(x: number, y: number, color: string, n: number): void {
    const m = Math.round(n * fxMul());
    for (let i = 0; i < m; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      this.parts.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, t: 0,
        life: 0.5 + Math.random() * 0.4, color, size: 0.08 + Math.random() * 0.08,
      });
    }
  }
  ring(x: number, y: number, r: number, color: string): void {
    this.rings.push({ x, y, r, color, t: 0, life: 0.35 });
  }
  /** A rising label at a view point. Where it goes among the others is the renderer's to decide
   *  (floatLayout.ts); this just puts it there. */
  floater(x: number, y: number, text: string, color: string, pri = 2): void {
    this.floaters.push({ x, y0: y, y, pri, text, color, t: 0, life: FLOAT_LIFE, rush: null, view: null });
    hurryOldest(this.floaters);
  }
  /** The labels up now, for the layout. */
  floatBoxes(out: LiveBox[]): void {
    for (const fl of this.floaters) {
      if (fl.rush !== null) continue;
      const b = floatBox(fl.text);
      out.push({
        x: fl.x, y: fl.y, w: b.w, h: b.h, pri: fl.pri - (AGE_PRI * fl.t) / fl.life, key: fl.text,
        evict: () => (fl.rush = RUSH),
        // the same words again: it stays where it is and lives on, brightening if it was fading
        refresh: () => (fl.life = Math.max(fl.life, fl.t + FLOAT_LIFE * 0.7)),
      });
    }
  }
  /** The white hex over a tile the player tapped. */
  markAt(x: number, y: number): void {
    this.marker = { x, y, t: 0.6 };
  }

  draw(f: Frame): void {
    const dt = f.dt;
    // marker (under the sprites)
    const mp = this.mark.p.clear();
    const m = this.marker;
    if (m && m.t > 0) {
      m.t -= dt;
      mp.a = Math.max(0, Math.min(1, m.t * 2));
      mp.hex(m.x, m.y, 0.55 + (1 - m.t) * 0.2, null, '#ffffff', 0.08);
      mp.a = 1;
    }
    this.pics.update(f);
    const p = this.fx.p.clear();
    this.projectiles(f.eng, f.cam, f.alpha, f);
    for (const e of this.parts) {
      e.t += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 6 * dt;
    }
    for (const e of this.rings) e.t += dt;
    prune(this.parts, expired);
    prune(this.rings, expired);
    for (const e of this.parts) {
      if (!inView(f.vis, e.x, e.y)) continue;
      p.a = 1 - e.t / e.life;
      p.circle(e.x, e.y, e.size, e.color);
    }
    for (const e of this.rings) {
      const k = 1 - e.t / e.life;
      p.a = k;
      p.circle(e.x, e.y, e.r * (1 - k * 0.5), null, e.color, 0.1);
    }
    p.a = 1;
    // rising labels
    const zoom = f.cam.scale, calm = reduceMotion();
    for (const fl of this.floaters) {
      fl.t += dt;
      // it rises fast and settles (still, with reduced motion: it only fades)
      fl.y = calm ? fl.y0 : fl.y0 - FLOAT_RISE * easeOutCubic(fl.t / FLOAT_LIFE);
      if (fl.rush !== null) fl.rush = Math.max(0, fl.rush - dt);
    }
    prune(this.floaters, floaterDone);
    for (const fl of this.floaters) {
      // a number (gold taken) is a picture number on the board; words stay a Text at screen size
      if (!fl.view) {
        fl.view = NUM_TEXT.test(fl.text) ? new Num() : label(fl.text, { size: 10, color: fl.color });
        this.labels.addChild(fl.view);
      }
      if (fl.view instanceof Text) {
        setLabel(fl.view, fl.text, { size: FLOAT_FONT * zoom, color: fl.color, weight: 900, stroke: 'rgba(0,0,0,0.6)' });
        fl.view.scale.set(1 / zoom);
      } else fl.view.set(fl.text, { h: 0.5, tint: fl.color, screen: zoom });
      fl.view.position.set(fl.x, fl.y);
      fl.view.alpha = floaterAlpha(fl.t, fl.life, fl.rush);
    }
  }

  private projectiles(eng: Engine, cam: Camera, alpha: number, f: Frame): void {
    const p = this.fx.p;
    for (const pr of eng.projs) {
      if (pr.life <= 0) continue;
      const q = cam.lerpPos(pr, alpha);
      q.y += cam.lift(flightHeight(pr, alpha));
      if (!inView(f.vis, q.x, q.y)) continue;
      const from = cam.view(pr.px, pr.py), to = cam.view(pr.x, pr.y);
      from.y += cam.lift(flightHeight(pr, 0));
      to.y += cam.lift(flightHeight(pr, 1));
      const a = Math.atan2(to.y - from.y, to.x - from.x);
      const ca = Math.cos(a), sa = Math.sin(a);
      this.trail(pr, q.x, q.y, a, f.dt, cam, alpha);
      switch (pr.kind) {
        case 'bolt':
        case 'arrow':
          p.line([q.x - ca * 0.35, q.y - sa * 0.35, q.x, q.y], pr.kind === 'bolt' ? '#fef3c7' : '#d6d3d1', 0.07);
          break;
        case 'tower':
          p.line([q.x - ca * 0.4, q.y - sa * 0.4, q.x, q.y], pr.team === TEAM_BLUE ? '#bfdbfe' : '#fecaca', 0.1);
          break;
        case 'stone':
          p.circle(q.x, q.y, 0.08, '#a8a29e');
          break;
        case 'orb':
          p.circle(q.x, q.y, 0.14, COL.coin);
          p.circle(q.x, q.y, 0.24, 'rgba(253,224,71,0.3)');
          break;
        case 'fire':
          p.circle(q.x, q.y, 0.16, '#fb923c');
          p.circle(q.x, q.y, 0.28, 'rgba(251,146,60,0.35)');
          break;
      }
    }
  }

  /** A projectile's muzzle flash (the first frame it is seen, if it has only just left) and its
   *  trail: TRAIL's rate of pieces per second, spread evenly along the stretch flown since the last
   *  frame so a fast shot leaves a line and not a row of beads. */
  private trail(pr: Projectile, x: number, y: number, a: number, dt: number, cam: Camera, alpha: number): void {
    let s = this.seen.get(pr);
    if (!s) {
      s = { x, y, acc: Math.random() };
      this.seen.set(pr, s);
      // a replay sought into the middle of a volley sees shots already half way: no flash for those
      const m = MUZZLE[pr.kind];
      if (m && pr.life >= PROJ.life - 2) {
        const l = launchPoint(pr, alpha);
        const v = cam.view(l.x, l.y);
        emitFx(m, v.x, v.y + cam.lift(PROJ.launchDy), { dir: a });
      }
    }
    const t = TRAIL[pr.kind];
    if (t && dt > 0) {
      s.acc += t.rate * fxMul() * dt;
      const n = Math.floor(s.acc);
      s.acc -= n;
      for (let i = 0; i < n; i++) {
        const u = (i + 1) / n;
        emitFx(t.fx, s.x + (x - s.x) * u, s.y + (y - s.y) * u);
      }
    }
    s.x = x;
    s.y = y;
  }

  destroy(): void {
    this.reset();
    this.pics.destroy();
    this.root.destroy({ children: true });
    this.under.destroy({ children: true });
  }
}
