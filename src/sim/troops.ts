// Troops on the move: targeting, marching down the flow field, pathing around rocks, keeping
// apart, capturing tiles; and the missiles in flight.

import { claimTile, damage, fire, moveToward, nearestEnemyBuilding, nearestEnemyMobile, nearestPrey } from './combat';
import { bfsStep } from './path';
import type { Engine } from './engine';
import { dist, dist2, isqrt, muldiv } from './fixed';
import { hexDist, WORLD_H, WORLD_W } from './hex';
import { BASE_POS, baseTile } from './map';
import { ALLY_BUBBLE, enemyOf, PROJ, UNITS } from './rules';
import type { Entity, Unit } from './types';

export function updateUnits(e: Engine): void {
  const us = e.units;
  for (const u of us) {
    if (!u.alive) continue;
    const def = UNITS[u.type];
    if (u.cd > 0) u.cd--;
    if (--u.retT <= 0) {
      u.retT = 9 + e.rng.unit.int(4);
      // Preferred prey first, hunted across the wider `seek` radius, then whatever is nearest.
      const hunted = def.prefer === 'bld'
        ? nearestEnemyBuilding(e, u.team, u.x, u.y, def.seek)
        : def.prefer ? nearestPrey(e, u.team, u.x, u.y, def.seek, def.prefer) : null;
      const t = hunted || nearestEnemyMobile(e, u.team, u.x, u.y, def.aggroMobile) ||
        nearestEnemyBuilding(e, u.team, u.x, u.y, def.aggroBuilding);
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
          if (def.ranged) fire(e, u, tg, def.dmg, def.ranged, PROJ.unit, def.splash, def.bldMult);
          else {
            damage(e, tg, def.dmg, u.team, def.bldMult);
            u.lungeT = e.tick;
            e.emit('melee', { team: u.team, x: tg.x, y: tg.y, kind: tg.kind });
          }
        }
        if (Math.abs(tg.x - u.x) > 50) u.face = tg.x > u.x ? 1 : -1;
      } else unitStepToward(e, u, tg, def.speed);
    } else if (u.hold) unitMuster(e, u, def.speed);
    else unitMarch(e, u, def.speed);
  }
  separate(e);
  // tile capture, and the dead swept out in the same pass
  let dead = 0;
  for (const u of e.units) {
    if (!u.alive) {
      dead++;
      e.ents.delete(u.id);
      continue;
    }
    const t = e.tileAt(u.x, u.y);
    if (t && t.i !== u.tile) {
      u.tile = t.i;
      claimTile(e, u.team, t);
    }
  }
  if (dead) e.units = e.units.filter((u) => u.alive);
}

/** Push overlapping units apart through a uniform grid (after Potion Siege's spatial hash):
 *  each unit only meets its own and the 8 surrounding cells. Pairs run in index order.
 *
 *  The grid is three scratch arrays kept between ticks, not a Map rebuilt each tick: this was
 *  23% of the sim's time before. A cell holds the head of a linked list of unit indexes, and
 *  `gStamp` says which call that head belongs to, so nothing is cleared between ticks. The lists
 *  are built back to front so that walking one gives ascending indexes — the pair order the
 *  nudges depend on, and the reason the golden hashes do not move. */
let gHead = new Int32Array(0);
let gStamp = new Int32Array(0);
let gNext = new Int32Array(0);
let gCol = new Int32Array(0);
let gRow = new Int32Array(0);
let gPx = new Int32Array(0);
let gPy = new Int32Array(0);
let gGen = 0;

function separate(e: Engine): void {
  const us = e.units;
  let maxR = 0;
  for (const u of us) if (u.alive && UNITS[u.type].size > maxR) maxR = UNITS[u.type].size;
  // wide enough that the furthest pair the test below can still push apart lands in a
  // neighbouring cell: two of the largest bodies, plus the elbow room allies keep
  const cell = Math.max(200, muldiv(maxR, 18, 10) + ALLY_BUBBLE);
  const gw = Math.trunc(WORLD_W / cell) + 1;
  const gh = Math.trunc(WORLD_H / cell) + 1;
  const cells = gw * gh;
  if (gHead.length < cells) {
    gHead = new Int32Array(cells);
    gStamp = new Int32Array(cells);
    gGen = 0;
  }
  if (gNext.length < us.length) {
    gNext = new Int32Array(us.length + 64);
    gCol = new Int32Array(us.length + 64);
    gRow = new Int32Array(us.length + 64);
    gPx = new Int32Array(us.length + 64);
    gPy = new Int32Array(us.length + 64);
  }
  gPx.fill(0, 0, us.length);
  gPy.fill(0, 0, us.length);
  // the debug probe (unitDebug.ts) only watches: what walking did this tick, before the crowd
  const probe = e.probe;
  if (probe) {
    probe.tick = e.tick;
    probe.push.clear();
    for (const u of us) if (u.alive) probe.push.set(u.id, { walk: [u.x - u.px, u.y - u.py], raw: [0, 0], cap: [0, 0], got: [0, 0] });
  }
  const gen = ++gGen;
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
    nudge(e, u, px, py);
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
function nudge(e: Engine, u: Unit, dx: number, dy: number): void {
  if (standable(e, u.x + dx, u.y + dy)) {
    u.x += dx;
    u.y += dy;
    return;
  }
  if (!dx || !dy) return;
  if (standable(e, u.x + dx, u.y)) u.x += dx;
  else if (standable(e, u.x, u.y + dy)) u.y += dy;
}

/** Somewhere a push may end: on the map, and not inside an obstacle. Stricter than blocked(),
 *  which lets walking leave the grid — being crowded off the edge is nobody’s decision. */
function standable(e: Engine, x: number, y: number): boolean {
  const t = e.tileAt(x, y);
  return !!t && !t.obst;
}

/** Is (x, y) inside a rock, a tree or a cactus? Off the map counts as open, exactly as walking
 *  off the edge always has: only the obstacles the pathing already routes around block here. */
function blocked(e: Engine, x: number, y: number): boolean {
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
function walk(e: Engine, u: Unit, tx: number, ty: number, speed: number): boolean {
  const x0 = u.x, y0 = u.y;
  const done = moveToward(u, tx, ty, speed);
  // the open-ground case costs one tile lookup and nothing else; the rest only runs on a rock
  if (!blocked(e, u.x, u.y)) return done;
  if (blocked(e, x0, y0)) return done;
  const nx = u.x, ny = u.y;
  u.x = x0;
  u.y = y0;
  if (nx !== x0 && !blocked(e, nx, y0)) {
    u.x = nx;
    if (Math.abs(nx - x0) > 50) u.face = nx > x0 ? 1 : -1;
  } else if (ny !== y0 && !blocked(e, x0, ny)) {
    u.y = ny;
  }
  return false;
}

function unitStepToward(e: Engine, u: Unit, tg: Entity, speed: number): void {
  const cur = e.tileAt(u.x, u.y);
  const tt = e.tileAt(tg.x, tg.y);
  if (!cur || !tt || cur.i === tt.i || cur.nb.includes(tt.i)) {
    walk(e, u, tg.x, tg.y, speed);
    return;
  }
  if (u.step < 0 || u.step === cur.i) {
    u.step = bfsStep(e.tiles, cur.i, tt.i);
  }
  if (u.step >= 0) {
    const s = e.tiles[u.step];
    if (walk(e, u, s.x, s.y, speed)) u.step = -1;
  } else walk(e, u, tg.x, tg.y, speed);
}

/** Where a troop waits for the wave. It marches off down the same flow field as everyone else and
 *  stops when it has made enough ground; the squad arrives as a line standing across the board
 *  instead of a knot at the door.
 *
 *  Two earlier tries both failed the same way, and the reason is worth keeping: a waiting troop has
 *  to have somewhere to walk TO, and that somewhere has to be far enough that the walk is a walk.
 *  First it waited on the spot it was trained -- a squad standing inside the barracks' own picture,
 *  the one place on the board where nothing ever happened. Then it waited on a rank a few hundred
 *  units out from the door (MUSTER_OUT 700, two fifths of a tile): at militia speed that is half a
 *  second of walking out of each 15 s wave, which from a player's seat is still standing still.
 *
 *  So the distance is measured in hexes now, not in fractions of one. HOLD_MARCH is how far from
 *  its own door a troop gets before it stands: four hexes is five to nine seconds of walking
 *  depending on the unit, a third to a half of the wave, and it leaves the squad spread across four
 *  rows of hexes rather than stacked on one tile. HOLD_LINE is the brake: measured from the ENEMY
 *  castle, because what must not happen is a waiting troop drifting into something that shoots
 *  back. The bases sit 16 hexes apart, so two lines at 11 from each other's castle stand 6 hexes
 *  apart -- clear of the widest aggro (the adept's 3.5 tiles) and of `seek` (4), so the lines face
 *  each other and wait instead of trickling into a fight a few at a time.
 *
 *  The brake lifts when the door itself is already inside the line: a barracks built that far
 *  forward is the player's own doing, and a troop that cannot step out of its own building is the
 *  bug this replaces. A troop whose barracks has been destroyed keeps the brake and nothing else,
 *  so it walks up to the same line the rest of its wave is holding rather than stopping where the
 *  building used to be. */
export const HOLD_MARCH = 4, HOLD_LINE = 11;

function unitMuster(e: Engine, u: Unit, speed: number): void {
  const here = e.tileAt(u.x, u.y);
  // Off the grid, the hold line means nothing — there is no tile to measure it from. Let the march
  // walk it back onto the map first.
  if (!here) {
    unitMarch(e, u, speed);
    return;
  }
  const foe = BASE_POS[enemyOf(u.team)]!;
  const bar = e.live(u.bar);
  const bt = bar ? e.tileAt(bar.x, bar.y) : null;
  if (bt && hexDist(here.c, here.r, bt.c, bt.r) >= HOLD_MARCH) return;
  if (hexDist(here.c, here.r, foe.c, foe.r) <= HOLD_LINE &&
    (!bt || hexDist(bt.c, bt.r, foe.c, foe.r) > HOLD_LINE)) return;
  unitMarch(e, u, speed);
}

/** Down the enemy castle's flow field; ties between equally good tiles split by the unit's lane. */
function unitMarch(e: Engine, u: Unit, speed: number): void {
  const field = e.flow[enemyOf(u.team)]!;
  const cur = e.tileAt(u.x, u.y);
  if (!cur) {
    // Off the edge of the grid. The lane offset aims a little to the side of the step tile's
    // centre, and in the border columns that lands outside the map, where there is no tile to read
    // a flow value from. This used to return, and nothing else would ever move the troop back:
    // `nudge` refuses a push that ends off the map, so it stood at the border for the rest of
    // the match. Head for the enemy castle, which is inside the map, and it is back on the grid in a
    // step or two.
    u.step = -1;
    const goal = e.tiles[baseTile(enemyOf(u.team))];
    walk(e, u, goal.x, goal.y, speed);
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
      const goal = e.tiles[baseTile(enemyOf(u.team))];
      walk(e, u, goal.x, goal.y, speed);
      return;
    }
    u.step = best[Math.trunc((u.lane * best.length) / 1000) % best.length];
  }
  const s = e.tiles[u.step];
  const off = muldiv(u.lane - 500, 6, 10); // aim a bit off-centre per unit so groups spread
  if (walk(e, u, s.x + off, s.y, speed)) u.step = -1;
  else {
    const here = e.tileAt(u.x, u.y);
    if (here && here.i === u.step) u.step = -1;
  }
}

// ---------- projectiles ----------
export function updateProjectiles(e: Engine): void {
  for (const p of e.projs) {
    p.life--;
    const tg = e.live(p.tgt);
    if (tg) {
      p.tx = tg.x;
      p.ty = tg.y - PROJ.aimDy;
    }
    const dx = p.tx - p.x, dy = p.ty - p.y;
    const d = dist(dx, dy);
    if (d <= p.speed) {
      p.life = 0;
      p.x = p.tx;
      p.y = p.ty;
      if (tg) damage(e, tg, p.dmg, p.team, p.bm);
      if (p.splash) {
        const r2 = p.splash * p.splash;
        // reach is measured from the ground under the aim point, not from the aim point itself:
        // ty is aimDy above the target's feet, and measured from there a splash reached further
        // world-north than south -- the same way for both teams, so it was not a mirror (D140)
        const cx = p.tx, cy = p.ty + PROJ.aimDy;
        // Inlined rather than enemiesOf(): that built an array of every enemy on the map for
        // every splash hit. Same order (guard first, then troops in index order) and the same
        // reach test, so the result is identical; nothing here removes a unit from e.units.
        const g = e.guards[enemyOf(p.team)];
        if (!g.dead && g !== tg && dist2(g.x - cx, g.y - cy) < r2) {
          damage(e, g, Math.trunc(p.dmg / 2), p.team, 1);
        }
        for (const v of e.units) {
          if (!v.alive || v.team === p.team || v === tg) continue;
          if (dist2(v.x - cx, v.y - cy) < r2) damage(e, v, Math.trunc(p.dmg / 2), p.team, 1);
        }
        e.emit('ring', { x: cx, y: cy, r: p.splash, kind: p.kind });
      }
      // where and with what it landed is for the view's impact (fx); nothing in the sim reads events
      e.emit('hit', { team: p.team, victim: tg ? tg.team : 0, x: p.tx, y: p.ty, kind: p.kind });
    } else {
      p.x += muldiv(dx, p.speed, d);
      p.y += muldiv(dy, p.speed, d);
    }
  }
  let gone = 0;
  for (const p of e.projs) if (p.life <= 0) gone++;
  if (gone) e.projs = e.projs.filter((p) => p.life > 0);
}
