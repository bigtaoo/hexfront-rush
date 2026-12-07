// The replay's debug overlay (src/app/watchCtl.ts turns it on, local hosts only): why a troop is
// where it is. For the selected troop: the tiles it means to walk (its route), the tile it steps to,
// the point it aims at, its target and how close counts as in reach, the trail it left, and what
// the crowd did to it last tick as arrows. With `all`, every troop's push and the troops that have
// stood stuck (sim/standWatch.ts StandWatch) or walked off the grid.
//
// Arrows, scaled ARROW times (a tick's movement is a few hundredths of a tile):
//   green  its own walk this tick          red     the crowd's summed push, uncapped
//   orange that push capped (what was asked) white   what it actually moved under the push
// Everything is drawn in view units on the world container, so it pans and zooms with the board;
// line widths are divided by the scale to stay a pixel or two wide.

import { Container, Graphics } from 'pixi.js';
import type { Engine } from '../sim/engine';
import type { CrowdProbe } from '../sim/unitDebug';
import type { Unit } from '../sim/types';
import type { Frame } from './frame';
import type { Pt } from './viewConst';

/** How much longer than one tick's movement an arrow is drawn. */
export const ARROW = 12;
/** Ticks of the selected troop's trail kept. */
const TRAIL = 300;

const C = { sel: 0xfde047, route: 0x22d3ee, step: 0x38bdf8, aim: 0xf0abfc, tgt: 0xf87171, reach: 0xfca5a5, trail: 0xe5e7eb, walk: 0x4ade80, raw: 0xef4444, cap: 0xfb923c, got: 0xffffff, stuck: 0xff2d55, off: 0xa855f7 };

export class DebugLayer {
  readonly root = new Container();
  private readonly g = new Graphics();
  on = false;
  /** Every troop's push, the stuck and the off-grid ones; else the selected troop alone. */
  all = false;
  /** The selected troop's id (0: none). */
  sel = 0;
  probe: CrowdProbe | null = null;
  /** Ticks a troop has stood stuck (StandWatch.stuckFor), 0 when it has not. */
  stuck: ((id: number) => number) | null = null;
  private trail: { x: number; y: number; t: number }[] = [];
  private trailOf = 0;
  /** Whether the last frame drew anything. */
  private drawn = false;

  constructor() {
    this.root.addChild(this.g);
  }

  /** The trail is history: a seek or another troop starts it afresh. */
  clearTrail(): void {
    this.trail = [];
  }

  /** Once a tick (WatchCtl feeds every tick it runs, drawn or not): the selected troop's trail
   *  gets a point. A tick that does not follow the last point (a seek, or ticks run unfed) starts
   *  it afresh, so the trail never draws a straight line across a jump. */
  noteTick(eng: Engine): void {
    const u = this.sel ? eng.units.find((x) => x.id === this.sel && x.alive) : undefined;
    if (!u) return;
    const last = this.trail[this.trail.length - 1];
    if (this.trailOf !== u.id || (last && last.t !== eng.tick - 1)) {
      this.trail = [];
      this.trailOf = u.id;
    }
    if (last?.t === eng.tick) return;
    this.trail.push({ x: u.x, y: u.y, t: eng.tick });
    if (this.trail.length > TRAIL) this.trail.shift();
  }

  draw(f: Frame): void {
    const g = this.g;
    // cleared only when on or just turned off: an empty Graphics cleared every frame still told Pixi
    // its shape had changed, every frame of every match (D191)
    if (this.on || this.drawn) g.clear();
    this.drawn = this.on;
    if (this.root.visible !== this.on) this.root.visible = this.on;
    if (!this.on) return;
    const { eng, cam } = f;
    const px = 1 / cam.scale;
    const at = (x: number, y: number): Pt => cam.view(x, y);
    const line = (a: Pt, b: Pt, color: number, w: number, alpha = 1): void => {
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color, width: w * px, alpha });
    };
    const arrow = (u: Unit, v: [number, number], color: number, w: number): void => {
      if (!v[0] && !v[1]) return;
      const a = at(u.x, u.y), b = at(u.x + v[0] * ARROW, u.y + v[1] * ARROW);
      line(a, b, color, w);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      if (len < 4 * px) return;
      const ux = dx / len, uy = dy / len, h = Math.min(len * 0.4, 7 * px);
      line(b, { x: b.x - (ux - uy * 0.5) * h, y: b.y - (uy + ux * 0.5) * h }, color, w);
      line(b, { x: b.x - (ux + uy * 0.5) * h, y: b.y - (uy - ux * 0.5) * h }, color, w);
    };
    /** A world circle, foreshortened as the board is. */
    const ring = (x: number, y: number, r: number, color: number, w: number, alpha = 1): void => {
      const n = 28;
      for (let i = 0; i <= n; i++) {
        const p = at(x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r);
        if (i) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.stroke({ color, width: w * px, alpha });
    };
    const pushes = (u: Unit): void => {
      const p = this.probe?.push.get(u.id);
      if (!p || this.probe!.tick !== eng.tick - 1) return;
      arrow(u, p.walk, C.walk, 2);
      arrow(u, p.raw, C.raw, 1.5);
      arrow(u, p.cap, C.cap, 2);
      arrow(u, p.got, C.got, 2.5);
    };

    if (this.all) {
      for (const u of eng.units) {
        if (!u.alive) continue;
        pushes(u);
        if (!eng.tileAt(u.x, u.y)) ring(u.x, u.y, 380, C.off, 3);
        else if (this.stuck?.(u.id)) ring(u.x, u.y, 380, C.stuck, 3);
      }
    }
    const u = this.sel ? eng.units.find((x) => x.id === this.sel && x.alive) : undefined;
    if (!u) return;
    this.drawSelected(eng, u, at, line, ring, px);
    if (!this.all) pushes(u);
  }

  private drawSelected(
    eng: Engine,
    u: Unit,
    at: (x: number, y: number) => Pt,
    line: (a: Pt, b: Pt, color: number, w: number, alpha?: number) => void,
    ring: (x: number, y: number, r: number, color: number, w: number, alpha?: number) => void,
    px: number,
  ): void {
    const g = this.g;
    // the trail: where it has been, a point a tick (noteTick), up to the tick on screen
    if (this.trailOf !== u.id) this.trail = [];
    for (let i = 1; i < this.trail.length && this.trail[i]!.t <= eng.tick; i++) {
      const a = this.trail[i - 1]!, b = this.trail[i]!;
      line(at(a.x, a.y), at(b.x, b.y), C.trail, 1.5, 0.35 + (0.5 * i) / this.trail.length);
    }

    const plan = eng.unitDebug.unitPlan(u);
    const me = at(u.x, u.y);
    // the route: the tiles ahead, from where it stands
    let prev = me;
    for (const ti of plan.route) {
      const t = eng.tiles[ti]!;
      const p = at(t.x, t.y);
      line(prev, p, C.route, 2, 0.9);
      g.circle(p.x, p.y, 3.5 * px).fill({ color: C.route, alpha: 0.9 });
      prev = p;
    }
    if (plan.step >= 0) {
      const t = eng.tiles[plan.step]!;
      ring(t.x, t.y, 420, C.step, 2.5);
    }
    const aim = at(plan.aimX, plan.aimY);
    line({ x: aim.x - 5 * px, y: aim.y - 5 * px }, { x: aim.x + 5 * px, y: aim.y + 5 * px }, C.aim, 2);
    line({ x: aim.x - 5 * px, y: aim.y + 5 * px }, { x: aim.x + 5 * px, y: aim.y - 5 * px }, C.aim, 2);
    if (plan.tgt) {
      line(me, at(plan.tgtX, plan.tgtY), C.tgt, 1.5, 0.9);
      ring(plan.tgtX, plan.tgtY, plan.reach, C.reach, 1.5, 0.8);
    }
    ring(u.x, u.y, 330, C.sel, 3);
  }
}
