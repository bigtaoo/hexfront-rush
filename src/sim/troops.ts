// Troops on the move: targeting, marching down the flow field, pathing around rocks, keeping
// apart, capturing tiles. The missiles in flight are projectiles.ts.

import { moveToward } from './combat';
import type { Engine } from './engine';
import { dist, isqrt, muldiv } from './fixed';
import { WORLD_H, WORLD_W } from './hex';
import { baseTile } from './map';
import { Medic } from './medic';
import { ALLY_BUBBLE, enemyOf, LAND_HOLD, PROJ, UNITS } from './rules';
import type { Entity, Unit } from './types';

/** Past any distance on the map (world units squared stay well inside an int). */
const FAR_AWAY = WORLD_W + WORLD_H;

/** The troops at work (Engine.troops): each one picks a target, fights or walks, the crowd is
 *  pushed apart and the ground they stand on is taken. The troops are the engine's state
 *  (Engine.units); this keeps only the crowd's scratch grid, rebuilt every tick. */
export class Troops {
  private readonly e: Engine;
  private gHead = new Int32Array(0);
  private gStamp = new Int32Array(0);
  private gNext = new Int32Array(0);
  private gCol = new Int32Array(0);
  private gRow = new Int32Array(0);
  private gPx = new Int32Array(0);
  private gPy = new Int32Array(0);
  private gGen = 0;
  private readonly medic: Medic;

  constructor(e: Engine) {
    this.e = e;
    this.medic = new Medic(e);
  }

  update(): void {
    const e = this.e;
    const us = e.units;
    for (const u of us) {
      if (!u.alive) continue;
      const def = UNITS[u.type];
      if (u.cd > 0) u.cd--;
      // still coming down onto the tile beside its barracks: it lands, then sets off (D180). The
      // hold is on its feet only -- it picks a target and strikes what is in reach from the first
      // tick, so a troop born at the front is not a free target for half a second
      const held = u.bar !== 0 && e.tick - u.bornT < LAND_HOLD;
      // a healer looks after its own side first (D261): it casts, stands by, or walks to a friend
      if (def.heal) {
        const f = this.medic.tend(u, def);
        if (f) {
          if (f !== u && !held) this.stepToward(u, f, def.speed);
          continue;
        }
      }
      if (--u.retT <= 0) {
        u.retT = 9 + e.rng.unit.int(4);
        // Preferred prey first, hunted across the wider `seek` radius, then whatever is nearest.
        const hunted = def.prefer === 'bld'
          ? e.combat.nearestEnemyBuilding(u.team, u.x, u.y, def.seek)
          : def.prefer ? e.combat.nearestPrey(u.team, u.x, u.y, def.seek, def.prefer) : null;
        const t = hunted || e.combat.nearestEnemyMobile(u.team, u.x, u.y, def.aggroMobile) ||
          e.combat.nearestEnemyBuilding(u.team, u.x, u.y, def.aggroBuilding);
        u.tgt = t ? t.id : 0;
        u.step = -1;
      }
      const tg = e.live(u.tgt);
      if (u.tgt && !tg) {
        u.tgt = 0;
        u.retT = 0;
      }
      if (tg) {
        const d = dist(tg.x - u.x, tg.y - u.y);
        const reach = def.range + Math.trunc(e.radiusOf(tg) / 2);
        if (d <= reach) {
          if (u.cd <= 0) {
            u.cd = def.rate;
            const dmg = e.power.unitBlow(u);
            if (def.ranged) e.traits.shot(u, tg, e.combat.fire(u, tg, dmg, def.ranged, PROJ.unit, e.traits.splash(u), def.bldMult));
            else {
              e.combat.damage(tg, dmg, u.team, def.bldMult);
              e.traits.sweep(u, tg, dmg);
              u.lungeT = e.tick;
              // a healer's blow is a cast that lands where it looks, with no missile in between
              if (def.heal) e.emit('hit', { team: u.team, victim: tg.team, x: tg.x, y: tg.y - PROJ.aimDy, kind: 'zap' });
              else e.emit('melee', { team: u.team, x: tg.x, y: tg.y, kind: tg.kind, unit: u.type });
            }
          }
          if (Math.abs(tg.x - u.x) > 50) u.face = tg.x > u.x ? 1 : -1;
        } else if (!held) this.stepToward(u, tg, def.speed);
      } else if (!held) this.march(u, def.speed);
    }
    this.separate();
    // tile capture, and the dead swept out in the same pass
    const dead: Unit[] = [], risen: Unit[] = [];
    for (const u of e.units) {
      if (!u.alive) {
        dead.push(u);
        e.ents.delete(u.id);
        continue;
      }
      if (u.risen === 1) risen.push(u);
      const t = e.tileAt(u.x, u.y);
      if (t && t.i !== u.tile) {
        u.tile = t.i;
        e.combat.claimTile(u.team, t);
      }
    }
    if (dead.length) {
      e.units = e.units.filter((u) => u.alive);
      e.traits.fallen(dead);
    }
    for (const u of risen) if (u.alive) e.traits.flames(u);
  }

  /** Push overlapping units apart through a uniform grid (after Potion Siege's spatial hash):
   *  each unit only meets its own and the 8 surrounding cells. Pairs run in index order.
   *
   *  The grid is scratch arrays kept between ticks, not a Map rebuilt each tick: this was
   *  23% of the sim's time before. A cell holds the head of a linked list of unit indexes, and
   *  `gStamp` says which call that head belongs to, so nothing is cleared between ticks. The lists
   *  are built back to front so that walking one gives ascending indexes — the pair order the
   *  nudges depend on, and the reason the golden hashes do not move. */
  private separate(): void {
    const e = this.e;
    const us = e.units;
    let maxR = 0;
    for (const u of us) if (u.alive && UNITS[u.type].size > maxR) maxR = UNITS[u.type].size;
    // wide enough that the furthest pair the test below can still push apart lands in a
    // neighbouring cell: two of the largest bodies, plus the elbow room allies keep
    const cell = Math.max(200, muldiv(maxR, 18, 10) + ALLY_BUBBLE);
    const gw = Math.trunc(WORLD_W / cell) + 1;
    const gh = Math.trunc(WORLD_H / cell) + 1;
    const cells = gw * gh;
    if (this.gHead.length < cells) {
      this.gHead = new Int32Array(cells);
      this.gStamp = new Int32Array(cells);
      this.gGen = 0;
    }
    if (this.gNext.length < us.length) {
      this.gNext = new Int32Array(us.length + 64);
      this.gCol = new Int32Array(us.length + 64);
      this.gRow = new Int32Array(us.length + 64);
      this.gPx = new Int32Array(us.length + 64);
      this.gPy = new Int32Array(us.length + 64);
    }
    const gHead = this.gHead, gStamp = this.gStamp, gNext = this.gNext, gCol = this.gCol, gRow = this.gRow;
    const gPx = this.gPx, gPy = this.gPy;
    gPx.fill(0, 0, us.length);
    gPy.fill(0, 0, us.length);
    // the debug probe (unitDebug.ts) only watches: what walking did this tick, before the crowd
    const probe = e.probe;
    if (probe) {
      probe.tick = e.tick;
      probe.push.clear();
      for (const u of us) if (u.alive) probe.push.set(u.id, { walk: [u.x - u.px, u.y - u.py], raw: [0, 0], cap: [0, 0], got: [0, 0] });
    }
    const gen = ++this.gGen;
    const col = (x: number) => Math.min(gw - 1, Math.max(0, Math.floor(x / cell)));
    const row = (y: number) => Math.min(gh - 1, Math.max(0, Math.floor(y / cell)));
    for (let i = us.length - 1; i >= 0; i--) {
      const u = us[i];
      if (!u.alive) continue;
      const cx = col(u.x), cy = row(u.y);
      gCol[i] = cx;
      gRow[i] = cy;
      const key = cx * gh + cy;
      gNext[i] = gStamp[key] === gen ? gHead[key] : -1;
      gStamp[key] = gen;
      gHead[key] = i;
    }
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (!a.alive) continue;
      // The cell each unit landed in, from the build pass. Nobody moves during the pair loop now,
      // so every pair measures the same positions and the order they come in cannot change the sum.
      const cx = gCol[i]!, cy = gRow[i]!;
      const sizeA = UNITS[a.type].size;
      for (let ox = -1; ox <= 1; ox++) {
        const gx = cx + ox;
        if (gx < 0 || gx >= gw) continue;
        for (let oy = -1; oy <= 1; oy++) {
          const gy = cy + oy;
          if (gy < 0 || gy >= gh) continue;
          const key = gx * gh + gy;
          if (gStamp[key] !== gen) continue;
          for (let j = gHead[key]; j >= 0; j = gNext[j]) {
            if (j <= i) continue;
            const b = us[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const min = muldiv(sizeA + UNITS[b.type].size, 9, 10) + (a.team === b.team ? ALLY_BUBBLE : 0);
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            if (d2 > 100) {
              const d = isqrt(d2), push = Math.trunc((min - d) / 2);
              if (push <= 0) continue;
              const nx = muldiv(dx, push, d), ny = muldiv(dy, push, d);
              gPx[i] -= nx; gPy[i] -= ny;
              gPx[j] += nx; gPy[j] += ny;
            } else {
              // Stacked all but exactly: there is no direction between them to push along (isqrt(0)
              // is 0, and dividing by it is how this pair used to be skipped, so two troops that
              // landed on the same point stayed welded together). Take a direction from the pair's
              // lanes instead: fixed per pair, so it is deterministic, and different pairs scatter
              // different ways. One tick of this is enough to put them back in the branch above.
              const push = Math.trunc(min / 4);
              const k = (a.lane + b.lane) & 3;
              const s = k & 2 ? -push : push;
              const nx = k & 1 ? s : 0, ny = k & 1 ? 0 : s;
              gPx[i] -= nx; gPy[i] -= ny;
              gPx[j] += nx; gPy[j] += ny;
            }
          }
        }
      }
    }

    // Now move everyone, once, by the sum of what leaned on them, and no further in one tick than
    // half their own stride. Letting every pair resolve its whole overlap on the spot was what
    // pinned troops down: a single ally inside the bubble is worth ~95 units of push against a
    // bowman's 40-unit step, and in a column four of them are inside it at once, so the crowd
    // outvoted the march and the unit random-walked on the same two tiles for the rest of the
    // match. Capped, walking always wins and the crowd still drains apart, just over a few ticks.
    for (let i = 0; i < us.length; i++) {
      const u = us[i];
      if (!u.alive) continue;
      let px = gPx[i]!, py = gPy[i]!;
      if (!px && !py) continue;
      const cap = Math.max(1, Math.trunc(UNITS[u.type].speed / 2));
      const d = isqrt(px * px + py * py);
      if (d > cap) {
        px = muldiv(px, cap, d);
        py = muldiv(py, cap, d);
      }
      const x0 = u.x, y0 = u.y;
      this.nudge(u, px, py);
      const p = probe?.push.get(u.id);
      if (p) {
        p.raw = [gPx[i]!, gPy[i]!];
        p.cap = [px, py];
        p.got = [u.x - x0, u.y - y0];
      }
    }
  }

  /** Shove a unit by (dx, dy), but never onto a rock or off the grid. A diagonal push that is
   *  refused is retried one axis at a time, exactly as walk() does: against a rock face the summed
   *  push points into the rock, yet its component along the face is perfectly legal and is what
   *  drains the crowd apart. Refusing the whole vector left the troops pressed against a wall
   *  interpenetrated until the crowd thinned. */
  private nudge(u: Unit, dx: number, dy: number): void {
    if (this.standable(u.x + dx, u.y + dy)) {
      u.x += dx;
      u.y += dy;
      return;
    }
    if (!dx || !dy) return;
    if (this.standable(u.x + dx, u.y)) u.x += dx;
    else if (this.standable(u.x, u.y + dy)) u.y += dy;
  }

  /** Somewhere a push may end: on the map, and not inside an obstacle. Stricter than blocked(),
   *  which lets walking leave the grid — being crowded off the edge is nobody’s decision. */
  private standable(x: number, y: number): boolean {
    const e = this.e;
    const t = e.tileAt(x, y);
    return !!t && !t.obst;
  }

  /** Is (x, y) inside a rock, a tree or a cactus? Off the map counts as open, exactly as walking
   *  off the edge always has: only the obstacles the pathing already routes around block here. */
  private blocked(x: number, y: number): boolean {
    const e = this.e;
    const t = e.tileAt(x, y);
    return !!(t && t.obst);
  }

  /** moveToward, but the step never ends inside an obstacle: when the straight line would put the
   *  troop on a rock, it is retried one axis at a time so the troop slides along the rock's face.
   *
   *  moveToward itself has no idea the map has obstacles — only `nudge` ever checked — so a troop
   *  marching with a lane offset would clip the corner of a hex nobody picked as its step and stand
   *  inside it, sometimes for half a minute. A troop that is somehow already in one walks out
   *  freely, or it would be stuck there for good. */
  private walk(u: Unit, tx: number, ty: number, speed: number): boolean {
    const x0 = u.x, y0 = u.y;
    const done = moveToward(u, tx, ty, speed);
    // the open-ground case costs one tile lookup and nothing else; the rest only runs on a rock
    if (!this.blocked(u.x, u.y)) return done;
    if (this.blocked(x0, y0)) return done;
    const nx = u.x, ny = u.y;
    u.x = x0;
    u.y = y0;
    if (nx !== x0 && !this.blocked(nx, y0)) {
      u.x = nx;
      if (Math.abs(nx - x0) > 50) u.face = nx > x0 ? 1 : -1;
    } else if (ny !== y0 && !this.blocked(x0, ny)) {
      u.y = ny;
    }
    return false;
  }

  private stepToward(u: Unit, tg: Entity, speed: number): void {
    const e = this.e;
    const cur = e.tileAt(u.x, u.y);
    const tt = e.tileAt(tg.x, tg.y);
    if (!cur || !tt || cur.i === tt.i || cur.nb.includes(tt.i)) {
      this.walk(u, tg.x, tg.y, speed);
      return;
    }
    if (u.step < 0 || u.step === cur.i) {
      u.step = e.paths.step(cur.i, tt.i);
    }
    if (u.step >= 0) {
      const s = e.tiles[u.step];
      if (this.walk(u, s.x, s.y, speed)) u.step = -1;
    } else this.walk(u, tg.x, tg.y, speed);
  }

  /** Where a troop with nothing better to do heads straight for: the enemy castle, or once that is
   *  rubble the nearest building the enemy has left (D343). */
  private goal(u: Unit): { x: number; y: number } {
    const e = this.e;
    const foe = enemyOf(u.team);
    if (!e.remnants.castleOf(foe)) {
      const b = e.combat.nearestEnemyBuilding(u.team, u.x, u.y, FAR_AWAY);
      if (b) return b;
    }
    return e.tiles[baseTile(foe)];
  }

  /** Down the enemy castle's flow field, or once it has fallen down the field to the nearest
   *  building the enemy has left (D343); ties between equally good tiles split by the unit's lane. */
  private march(u: Unit, speed: number): void {
    const e = this.e;
    const field = e.remnants.goalField(enemyOf(u.team));
    const cur = e.tileAt(u.x, u.y);
    if (!cur) {
      // Off the edge of the grid. The lane offset aims a little to the side of the step tile's
      // centre, and in the border columns that lands outside the map, where there is no tile to read
      // a flow value from. This used to return, and nothing else would ever move the troop back:
      // `nudge` refuses a push that ends off the map, so it stood at the border for the rest of
      // the match. Head for the enemy castle, which is inside the map, and it is back on the grid in a
      // step or two.
      u.step = -1;
      const goal = this.goal(u);
      this.walk(u, goal.x, goal.y, speed);
      return;
    }
    if (u.step < 0 || u.step === cur.i) {
      const best: number[] = [];
      let bd = field[cur.i];
      for (const n of cur.nb) {
        if (e.tiles[n].obst) continue;
        if (field[n] < bd) {
          bd = field[n];
          best.length = 0;
          best.push(n);
        } else if (field[n] === bd && best.length) best.push(n);
      }
      if (!best.length) {
        // A local minimum of the flow field, or a tile ringed by rocks: there is no better
        // neighbour to pick. This used to set step = -1 and return, which moves nothing and leaves
        // the same situation next tick, so the troop stood still for the rest of the match. Head
        // straight at the enemy castle instead and let `walk` slide it off the dead end.
        u.step = -1;
        const goal = this.goal(u);
        this.walk(u, goal.x, goal.y, speed);
        return;
      }
      u.step = best[Math.trunc((u.lane * best.length) / 1000) % best.length];
    }
    const s = e.tiles[u.step];
    const off = muldiv(u.lane - 500, 6, 10); // aim a bit off-centre per unit so groups spread
    if (this.walk(u, s.x + off, s.y, speed)) u.step = -1;
    else {
      const here = e.tileAt(u.x, u.y);
      if (here && here.i === u.step) u.step = -1;
    }
  }
}
