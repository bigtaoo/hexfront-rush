// Why is that troop where it is? Read-only answers for the replay's debug overlay
// (view/debugLayer.ts) and `npm run replay` (scripts/replay.ts): what a troop is doing this tick by
// the same branch updateUnits takes, the tiles it means to walk next, and what the crowd did to it.
//
// Nothing here writes to the engine's state. `unitPlan` re-derives the decision from the troop's
// own fields; the push numbers come from `Engine.probe`, which separate() fills only while one is
// attached and which is neither hashed nor snapshotted. The one shared thing touched is path.ts's
// BFS scratch, which every search overwrites before it reads, so a plan asked for between two
// ticks cannot change the next tick.

import type { Engine } from './engine';
import { dist } from './fixed';
import { baseTile } from './map';
import { bfsPath } from './path';
import { enemyOf, UNITS } from './rules';
import type { Entity, Unit } from './types';

/** One troop's tick in separate(): world units, x then y. */
export interface PushProbe {
  /** What its own walking moved it, before the crowd. */
  walk: [number, number];
  /** The summed push of everyone leaning on it, uncapped. */
  raw: [number, number];
  /** That push capped at half its stride: what nudge was asked for. */
  cap: [number, number];
  /** What it actually moved (rocks and the map's edge refuse a push, whole or per axis). */
  got: [number, number];
}

/** Engine.probe: the last tick's pushes by unit id. */
export interface CrowdProbe {
  tick: number;
  push: Map<number, PushProbe>;
}

export const newProbe = (): CrowdProbe => ({ tick: -1, push: new Map() });

/** The three branches of updateUnits: in reach of its target, walking to it, the march down the
 *  enemy castle's flow field. */
export type Doing = 'fight' | 'chase' | 'march';

export interface UnitPlan {
  doing: Doing;
  /** Off the grid: no tile underfoot, it heads straight for the enemy castle. */
  offGrid: boolean;
  tile: number;
  tgt: number;
  /** Where the target stands and how close counts as in reach (world units). */
  tgtX: number;
  tgtY: number;
  reach: number;
  tgtDist: number;
  /** The tile it is walking to now (u.step), -1 when it walks straight at something. */
  step: number;
  /** The tiles ahead, in order: the BFS to the target's tile when chasing, the flow field's
   *  descent (lane tie-break and all) when marching. Empty when it walks straight. */
  route: number[];
  /** The point the next step aims at (world units). */
  aimX: number;
  aimY: number;
}

/** Tiles of the flow-field descent to follow, at most. */
const ROUTE_MAX = 48;

/** The flow descent from `from`, picking ties the way unitMarch does for this troop's lane. */
function descent(e: Engine, u: Unit, from: number): number[] {
  const field = e.flow[enemyOf(u.team)]!;
  const out: number[] = [];
  let at = from;
  while (out.length < ROUTE_MAX) {
    const cur = e.tiles[at]!;
    const best: number[] = [];
    let bd = field[at]!;
    for (const n of cur.nb) {
      if (e.tiles[n]!.obst) continue;
      if (field[n]! < bd) {
        bd = field[n]!;
        best.length = 0;
        best.push(n);
      } else if (field[n] === bd && best.length) best.push(n);
    }
    if (!best.length) break;
    at = best[Math.trunc((u.lane * best.length) / 1000) % best.length]!;
    out.push(at);
  }
  return out;
}

/** How close to `tg` counts as in reach for `u` (world units), as updateUnits measures it. */
const reachOf = (e: Engine, u: Unit, tg: Entity): number => UNITS[u.type].range + Math.trunc(e.radiusOf(tg) / 2);

/** Just what StandWatch needs of unitPlan, without the route search: in reach of its target
 *  (`fight`) or anything else. */
export function standKind(e: Engine, u: Unit): 'fight' | 'other' {
  const tg = e.live(u.tgt);
  return tg && dist(tg.x - u.x, tg.y - u.y) <= reachOf(e, u, tg) ? 'fight' : 'other';
}

/** What `u` is doing and where it means to go, as of the state it is in now. */
export function unitPlan(e: Engine, u: Unit): UnitPlan {
  const cur = e.tileAt(u.x, u.y);
  const tg = e.live(u.tgt);
  const p: UnitPlan = {
    doing: 'march', offGrid: !cur, tile: cur ? cur.i : -1, tgt: tg ? tg.id : 0,
    tgtX: 0, tgtY: 0, reach: 0, tgtDist: 0, step: u.step, route: [], aimX: u.x, aimY: u.y,
  };
  if (tg) {
    p.tgtX = tg.x;
    p.tgtY = tg.y;
    p.reach = reachOf(e, u, tg);
    p.tgtDist = dist(tg.x - u.x, tg.y - u.y);
    p.doing = p.tgtDist <= p.reach ? 'fight' : 'chase';
    p.aimX = tg.x;
    p.aimY = tg.y;
    const tt = e.tileAt(tg.x, tg.y);
    if (p.doing === 'chase' && cur && tt && cur.i !== tt.i && !cur.nb.includes(tt.i)) {
      p.route = bfsPath(e.tiles, u.step >= 0 ? u.step : cur.i, tt.i) ?? [];
      if (u.step >= 0) p.route.unshift(u.step);
      if (u.step >= 0) {
        p.aimX = e.tiles[u.step]!.x;
        p.aimY = e.tiles[u.step]!.y;
      }
    }
    return p;
  }
  if (!cur) {
    const goal = e.tiles[baseTile(enemyOf(u.team))]!;
    p.aimX = goal.x;
    p.aimY = goal.y;
    return p;
  }
  if (u.step >= 0) {
    p.route = [u.step, ...descent(e, u, u.step)];
    p.aimX = e.tiles[u.step]!.x + Math.trunc(((u.lane - 500) * 6) / 10);
    p.aimY = e.tiles[u.step]!.y;
  } else p.route = descent(e, u, cur.i);
  return p;
}

// ---------- standing still with somewhere to be (the rule of scripts/lab/stuck.ts) ----------

/** Eight seconds, less than a fifth of a tile, and fewer than 30 ticks in reach of a target. */
export const STAND_WIN = 240, STAND_MOVED = 300, STAND_FIGHT = 30;

interface Stand {
  x: number;
  y: number;
  t: number;
  fight: number;
}

/** Feed it every tick (`see`), ask it who is stuck: a troop that has covered under STAND_MOVED in
 *  STAND_WIN ticks while it was not fighting.
 *  Ticks it was not fed (a seek back, or one forward that ran ticks without it) start it afresh:
 *  a window spanning them would count positions far apart in time as one tick apart. */
export class StandWatch {
  private readonly by = new Map<number, Stand>();
  private last = -1;

  see(e: Engine): void {
    if (e.tick === this.last) return;
    if (this.last >= 0 && e.tick !== this.last + 1) this.by.clear();
    this.last = e.tick;
    const live = new Set<number>();
    for (const u of e.units) {
      if (!u.alive) continue;
      live.add(u.id);
      let r = this.by.get(u.id);
      if (!r || dist(u.x - r.x, u.y - r.y) > STAND_MOVED) {
        this.by.set(u.id, { x: u.x, y: u.y, t: e.tick, fight: 0 });
        continue;
      }
      if (standKind(e, u) === 'fight') r.fight++;
    }
    for (const id of this.by.keys()) if (!live.has(id)) this.by.delete(id);
  }

  /** Ticks `id` has stood stuck (0 when it is not). */
  stuckFor(id: number): number {
    const r = this.by.get(id);
    if (!r || this.last - r.t < STAND_WIN || r.fight >= STAND_FIGHT) return 0;
    return this.last - r.t;
  }
}
