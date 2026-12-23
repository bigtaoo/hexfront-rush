// Fighting: spawning troops, targeting, missiles, damage and deaths, claiming tiles, and the
// buildings that shoot or train. The castle guard is in guard.ts.

import type { Engine } from './engine';
import { dist, dist2, muldiv } from './fixed';
import type { Tile } from './map';
import { BIG_HP, BUILD, enemyOf, GUARD, PROJ, siegePct, TEAM_BLUE, TEAM_RED, unitCap, UNITS, type Missile, type Prefer, type UnitKey } from './rules';
import { isDown, type Building, type Entity, type Guard, type Projectile, type Unit } from './types';

/** Is this enemy the kind `p` hunts? The guard is nobody's prey: it is a fixture of the castle,
 *  not part of an army's composition, so hunting it would just be "walk at the castle". */
function isPrey(ent: Guard | Unit, p: Prefer): boolean {
  if (ent.kind !== 'unit') return false;
  const d = UNITS[ent.type];
  if (p === 'ranged') return d.ranged !== '';
  // the table's hp, not this side's (D370): "big" is a kind of troop, and one side's growth must not
  // turn its small troops into the enemy's prey
  if (p === 'big') return d.hp >= BIG_HP;
  return false;
}

/** Move m toward (tx, ty) by at most `step`; true when it arrived. */
export function moveToward(m: Guard | Unit, tx: number, ty: number, step: number): boolean {
  const dx = tx - m.x, dy = ty - m.y;
  const d = dist(dx, dy);
  if (d <= step || d < 1) {
    m.x = tx;
    m.y = ty;
    return true;
  }
  m.x += muldiv(dx, step, d);
  m.y += muldiv(dy, step, d);
  if (Math.abs(dx) > 50) m.face = dx > 0 ? 1 : -1;
  return false;
}

/** The fighting (Engine.combat): troops born, targets found, missiles fired, damage and deaths,
 *  ground taken, and the buildings that shoot or train. It keeps no state of its own. */
export class Combat {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  spawnUnit(team: number, type: UnitKey, x: number, y: number, barId: number): Unit {
    const e = this.e;
    const def = UNITS[type];
    const hp = e.power.unitHp(team, type);
    const t = e.tileAt(x, y);
    const u: Unit = {
      kind: 'unit', type, team, id: e.nextId++, x, y, px: x, py: y, hp, maxhp: hp,
      cd: Math.trunc(def.rate / 2), alive: 1, tgt: 0, retT: 0, step: -1, tile: t ? t.i : -1, bar: barId,
      hitT: -1000, lungeT: -1000, face: team === TEAM_BLUE ? 1 : -1, lane: e.rng.unit.int(1000), bornT: e.tick, mate: 0, casts: def.casts,
    };
    e.traits.born(u);
    e.units.push(u);
    e.ents.set(u.id, u);
    e.emit('spawn', { team, x, y, unit: type });
    return u;
  }

  nearestEnemyMobile(team: number, x: number, y: number, maxDist: number): Guard | Unit | null {
    const e = this.e;
    let best: Guard | Unit | null = null, bd = maxDist * maxDist;
    const g = e.guards[enemyOf(team)];
    if (!g.dead) {
      const d = dist2(g.x - x, g.y - y);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    for (const u of e.units) {
      if (!u.alive || u.team === team) continue;
      const d = dist2(u.x - x, u.y - y);
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  /** The nearest enemy troop of the hunted kind within `seek`, or null to fall back to the nearest
   *  enemy of any kind. The hunter walks past everything in between to get there — that exposure is
   *  the price of the preference, and the reason a preference can lose a matchup as well as win one. */
  nearestPrey(team: number, x: number, y: number, seek: number, p: Prefer): Unit | null {
    const e = this.e;
    let best: Unit | null = null, bd = seek * seek;
    for (const u of e.units) {
      if (!u.alive || u.team === team || !isPrey(u, p)) continue;
      const d = dist2(u.x - x, u.y - y);
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  nearestEnemyBuilding(team: number, x: number, y: number, maxDist: number): Building | null {
    const e = this.e;
    let best: Building | null = null, bd = maxDist * maxDist;
    for (const b of e.blds) {
      if (!b.alive || b.team === team) continue;
      const d = dist2(b.x - x, b.y - y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  fire(src: { x: number; y: number; team: number }, target: Entity, dmg: number, kind: Missile, speed: number, splash: number, bldMult: number): Projectile {
    const p: Projectile = {
      x: src.x, y: src.y - PROJ.launchDy, px: src.x, py: src.y - PROJ.launchDy, tgt: target.id, team: src.team,
      dmg, kind, speed, splash, bm: bldMult, tx: target.x, ty: target.y - PROJ.aimDy, life: PROJ.life,
    };
    this.e.projs.push(p);
    return p;
  }

  damage(target: Entity, amount: number, srcTeam: number, bldMult: number): void {
    const e = this.e;
    if (isDown(target)) return;
    if (target.kind === 'unit' && e.traits.blocks(target)) return;
    if (target.kind === 'bld') amount = e.power.razed(target, muldiv(amount * bldMult, siegePct(e.elapsed(), e.siegeAt), 100), srcTeam);
    target.hp -= amount;
    target.hitT = e.tick;
    if (target.kind !== 'unit') e.emit('dmg', { id: target.id, team: target.team, x: target.x, y: target.y, amount });
    if (target.kind === 'guard') target.lastHit = e.tick;
    if (target.hp <= 0 && !(target.kind === 'unit' && e.traits.rises(target))) this.kill(target, srcTeam);
  }

  private kill(t: Entity, srcTeam: number): void {
    const e = this.e;
    if (t.kind === 'guard') {
      t.dead = 1;
      t.hp = 0;
      t.respT = GUARD.respawn;
      t.aim = 0;
      t.regen = 0;
      t.waitT = 0;
      e.emit('burst', { x: t.x, y: t.y, burst: 'guard', n: 14 });
      e.emit('guardDown', { team: t.team, x: t.x, y: t.y });
    } else if (t.kind === 'unit') {
      t.alive = 0;
      e.emit('burst', { x: t.x, y: t.y, team: t.team, burst: 'unit', n: 8 });
      e.emit('unitDown', { team: t.team, x: t.x, y: t.y });
    } else {
      t.alive = 0;
      const tile = e.tiles[t.tile];
      tile.bld = 0;
      e.team[t.team].open[t.tile] = 0;
      tile.rubble = 1;
      tile.owner = srcTeam;
      // razing is the third way ground changes hands, so it moves the colour like the other two: the
      // bare hexes beside the wreck go back to no-man's-land (D134). It is the one that matters most
      // at the end of a match -- an enemy's built-up core is ground no building and no troop can push
      // back, since a hex with a building on it is not bare, so without this the last cards stop a
      // ring short of their castle and the siege has to be walked in by troops alone
      e.claims.pushBack(srcTeam, t.tile, e.claims.reachNow());
      e.blds.splice(e.blds.indexOf(t), 1);
      e.ents.delete(t.id);
      e.emit('burst', { x: t.x, y: t.y, burst: 'rubble', n: 22 });
      e.emit('bldDown', { team: t.team, x: t.x, y: t.y, kind: t.type });
      // the castle down is not the end (D343): its guard falls with it for good and its gold stops
      // (it was the income), but a side lives while it has one building standing
      if (t.type === 'base') this.fellCastle(t.team);
      if (!e.remnants.standing(t.team)) {
        e.endMatch(srcTeam, 'razed');
        return;
      }
      e.claims.recomputeOffers(TEAM_BLUE);
      e.claims.recomputeOffers(TEAM_RED);
    }
  }

  /** The castle of `team` is rubble: its guard goes down with it and never comes back (guard.ts
   *  waits on the castle), so the ground about the rubble has no keeper left. */
  private fellCastle(team: number): void {
    const e = this.e;
    const g = e.guards[team];
    if (g.dead) return;
    g.dead = 1;
    g.hp = 0;
    g.aim = 0;
    g.regen = 0;
    g.waitT = 0;
    e.emit('burst', { x: g.x, y: g.y, burst: 'guard', n: 14 });
    e.emit('guardDown', { team, x: g.x, y: g.y });
  }

  /** A troop or guard stands on tile t: it becomes the team's, unless it is a rock or under an
   *  enemy building. Ground changing hands moves the cards on it: the side that just lost it can
   *  no longer buy there and the side that took it can (claims.offerable, D134). Only this one
   *  tile's card can have moved, so this is two O(6) checks and not a sweep of the board -- which
   *  matters, because every troop on the field runs this every time it steps onto a free tile. */
  claimTile(team: number, t: Tile): void {
    const e = this.e;
    if (t.obst || t.owner === team) return;
    const b = e.ent(t.bld);
    if (b && b.team !== team) return;
    // taken FROM the enemy, not just picked up off no-man's-land: that is what pushes their claim
    // off the bare ground beyond (D134), the same hex-at-a-time advance a new building makes
    const taken = t.owner === enemyOf(team);
    t.owner = team;
    e.claims.offerAt(TEAM_BLUE, t.i);
    e.claims.offerAt(TEAM_RED, t.i);
    if (taken) e.claims.pushBack(team, t.i);
  }

  updateBuildings(): void {
    const e = this.e;
    const alive = [0, 0, 0];
    for (const u of e.units) if (u.alive) alive[u.team]++;
    const ready: Building[] = [];
    for (const b of e.blds) {
      const def = BUILD[b.type];
      if (def.dmg) {
        if (b.cd > 0) b.cd--;
        if (b.cd <= 0) {
          const target = this.nearestEnemyMobile(b.team, b.x, b.y, def.range!);
          if (target) {
            b.cd = def.rate!;
            this.fire(b, target, e.power.towerBlow(b), 'tower', PROJ.tower, def.splash || 0, 1);
          }
        }
      }
      // a barracks the opening hold keeps still trains nothing (Engine.holding)
      if (b.type === 'barracks' && b.unit && b.team !== e.holdTeam) {
        if (b.spawnT > 0) b.spawnT--;
        if (b.spawnT <= 0) ready.push(b);
      }
    }
    // A barracks trains on its own timer for the whole match; each new troop marches on the enemy
    // castle. At the team cap the timer stays full, and a freed slot goes to the rarest troop
    // waiting (the older barracks among equals): a capped army gets better, not just replaced.
    if (ready.length > 1) ready.sort((a, b) => b.rarity - a.rarity);
    const cap = unitCap(e.elapsed(), e.siegeAt);
    // troops standing on each tile, counted once on the first troop trained this tick and kept up
    // as the rest are born, rather than a sweep of every troop for every one trained
    let crowd: Int32Array | null = null;
    for (const b of ready) {
      if (alive[b.team] >= cap || !b.unit) continue;
      b.spawnT = UNITS[b.unit].spawn;
      if (!crowd) crowd = this.crowdByTile();
      // the one a militia brings along (D480) comes even when the first took the cap's last place:
      // a side at its cap would otherwise lose the trait just when it has the most barracks
      const n = e.traits.twin(b) ? 2 : 1;
      for (let k = 0; k < n; k++) this.train(b, b.unit, crowd);
      alive[b.team] += n;
    }
  }

  /** One troop comes out of its barracks, and stands in `crowd` from now on. */
  private train(b: Building, unit: UnitKey, crowd: Int32Array): void {
    const pick = this.e.rng.unit.int(1000);
    const t = this.birthTile(b, pick, crowd);
    const u = t
      ? this.spawnUnit(b.team, unit, t.x, t.y, b.id)
      : this.spawnUnit(b.team, unit, b.x + muldiv(pick, 500, 1000) - 250, b.y + (b.team === TEAM_BLUE ? -300 : 300), b.id);
    if (u.tile >= 0) crowd[u.tile]++;
  }

  /** How many live troops stand on each tile. */
  private crowdByTile(): Int32Array {
    const e = this.e;
    const n = new Int32Array(e.tiles.length);
    for (const u of e.units) if (u.alive && u.tile >= 0) n[u.tile]++;
    return n;
  }

  /** Where a barracks' new troop stands (D180): the centre of a free tile next to it, so it is not
   *  drawn on top of the building. Open ground is no rock, no building of either side, no rubble and
   *  not the enemy's (a troop never lands on enemy ground and takes it without having walked there);
   *  free is open ground no troop of either side stands on. Among those the side's own ground before
   *  no-man's-land, then the one nearest the enemy castle on the flow field the troops march down (once
   *  it has fallen, the nearest building the enemy has left: D343),
   *  and ties split by `pick` (0..999, from the sim's own stream, so a replay and both online peers
   *  agree). If every open neighbour has someone on it, the one with the fewest; null when none is
   *  open ground at all, and the troop comes out on the barracks' own tile as it used to. */
  private birthTile(b: Building, pick: number, crowd: Int32Array): Tile | null {
    const e = this.e;
    const home = e.tiles[b.tile];
    const field = e.remnants.goalField(enemyOf(b.team));
    const nb = home.nb;
    const best: Tile[] = [];
    let bestKey = Infinity;
    for (let k = 0; k < nb.length; k++) {
      const t = e.tiles[nb[k]];
      if (t.obst || t.bld || t.rubble || t.owner === enemyOf(b.team)) continue;
      const key = crowd[t.i] * 100000 + (t.owner === b.team ? 0 : 50000) + field[t.i];
      if (key < bestKey) {
        bestKey = key;
        best.length = 0;
      }
      if (key === bestKey) best.push(t);
    }
    return best.length ? best[Math.trunc((pick * best.length) / 1000)] : null;
  }
}
