// What a troop's trait (traits.ts, SideLoadout.trait) does in a match (D480). Each trait has one
// place that asks here: a troop born, a barracks' training, a blow or a shot, damage taken, a fall.
//
// A side without a trait has none of the counters below on its troops, buildings or missiles and
// draws nothing from the streams, so its match is the very match it was before traits existed
// (v42.test.ts). Everything a trait makes is told with the events every other blow has.

import type { Engine } from './engine';
import { dist2, muldiv } from './fixed';
import { TILE } from './hex';
import { enemyOf, UNITS } from './rules';
import { pctOf, UNIT_INDEX } from './sidePower';
import { traitStep } from './traits';
import type { Building, Entity, Guard, Projectile, Unit } from './types';

/** How far a slinger's stone bounces, an ogre's blow sweeps, and a colossus' fall and a drake's flames reach. */
const BOUNCE = muldiv(TILE, 13, 10), SWEEP = TILE, FALL = muldiv(TILE, 13, 10);
/** How far beside the first arrow the second one starts. */
const BESIDE = 250;

/** The traits at work (Engine.traits). It keeps no state of its own: the counters are the troops',
 *  the barracks' and the missiles', hashed and snapshotted like the rest. */
export class Traits {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  /** The number of this troop's trait on this side; 0: it has none. */
  private of(team: number, type: Unit['type']): number {
    const list = this.e.setupOf(team).trait;
    return list ? traitStep(type, list[UNIT_INDEX[type]]!) : 0;
  }

  /** What a new troop takes the field with: a shield's blocks. */
  born(u: Unit): void {
    if (u.type !== 'shield') return;
    const n = this.of(u.team, u.type);
    if (n) u.block = n;
  }

  /** How many more friends each of this healer's casts mends. */
  shared(u: Unit): number {
    return this.of(u.team, u.type);
  }

  /** Whether the troop this barracks has just trained brings one more along (militia). */
  twin(b: Building): boolean {
    if (b.unit !== 'militia') return false;
    const every = this.of(b.team, b.unit);
    if (!every) return false;
    b.trained = ((b.trained ?? 0) + 1) % every;
    return b.trained === 0;
  }

  /** The splash of this troop's missile: wider for an adept with the trait. */
  splash(u: Unit): number {
    const r = UNITS[u.type].splash;
    const n = u.type === 'adept' ? this.of(u.team, u.type) : 0;
    return n ? muldiv(r, 100 + n, 100) : r;
  }

  /** A missile has just left `u`. A slinger's stone will bounce once; what the bounce is worth is
   *  kept in hundredths, paid out when they make a whole point (a stone hits for 8, so rounding
   *  would eat a step). Every so many-th time a bowman looses a second arrow, a little to the side
   *  so that both are seen. */
  shot(u: Unit, tg: Entity, p: Projectile): void {
    if (u.type !== 'slinger' && u.type !== 'bowman') return;
    const n = this.of(u.team, u.type);
    if (!n) return;
    if (u.type === 'slinger') {
      const sum = p.dmg * n + (u.shots ?? 0), dmg = Math.trunc(sum / 100);
      u.shots = sum - dmg * 100;
      if (dmg) p.bounce = dmg;
      return;
    }
    u.shots = ((u.shots ?? 0) + 1) % n;
    if (u.shots === 0) this.e.combat.fire({ x: u.x + BESIDE, y: u.y, team: u.team }, tg, this.e.power.unitBlow(u), p.kind, p.speed, p.splash, p.bm);
  }

  /** A stone has landed on `hit` (null: on the spot where it stood): off it goes to the nearest
   *  other enemy, once. */
  bounce(p: Projectile, hit: Entity | null, x: number, y: number): void {
    if (!p.bounce) return;
    const e = this.e;
    const foe = e.guards[enemyOf(p.team)]!;
    let best: Guard | Unit | null = null, bd = BOUNCE * BOUNCE;
    if (!foe.dead && foe !== hit) {
      const d = dist2(foe.x - x, foe.y - y);
      if (d < bd) {
        bd = d;
        best = foe;
      }
    }
    for (const v of e.units) {
      if (!v.alive || v.team === p.team || v === hit) continue;
      const d = dist2(v.x - x, v.y - y);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    if (best) e.combat.fire({ x, y, team: p.team }, best, p.bounce, p.kind, p.speed, 0, 1);
  }

  /** An ogre's blow of `dmg` on `tg` sweeps the enemy troops beside it. */
  sweep(u: Unit, tg: Entity, dmg: number): void {
    const n = u.type === 'ogre' ? this.of(u.team, u.type) : 0;
    if (n) this.blast(u.team, tg.x, tg.y, SWEEP, pctOf(dmg, n), tg, 'sweep');
  }

  /** Whether a shield stops this blow whole. */
  blocks(u: Unit): boolean {
    if (!u.block) return false;
    u.block--;
    this.e.emit('hit', { team: enemyOf(u.team), victim: u.team, x: u.x, y: u.y, kind: 'block' });
    return true;
  }

  /** Whether a drake that has just been brought down gets up again: once in its life. */
  rises(u: Unit): boolean {
    if (u.type !== 'drake' || u.risen) return false;
    const n = this.of(u.team, u.type);
    if (!n) return false;
    u.risen = 1;
    u.hp = Math.max(1, pctOf(u.maxhp, n));
    u.maxhp = Math.max(u.maxhp, u.hp);
    return true;
  }

  /** The flames a drake got up in (Unit.risen 1, then 2), once this tick's blows are all dealt. */
  flames(u: Unit): void {
    u.risen = 2;
    this.blast(u.team, u.x, u.y, FALL, Math.trunc(pctOf(this.e.power.unitHp(u.team, 'drake'), this.of(u.team, 'drake')) / 2), null, 'rise');
  }

  /** The troops swept off the board this tick. It is done here and not in the blow that felled
   *  them, for a blow runs down the troop list: a crew that jumped out in the middle of a splash
   *  would be hit by that very splash, and two colossi would fall inside each other's fall. */
  fallen(dead: readonly Unit[]): void {
    for (const u of dead) {
      if (u.type !== 'breaker' && u.type !== 'colossus') continue;
      const n = this.of(u.team, u.type);
      if (!n) continue;
      if (u.type === 'colossus') this.blast(u.team, u.x, u.y, FALL, this.e.power.scaled(u, n), null, 'fall');
      else {
        const m = this.e.combat.spawnUnit(u.team, 'militia', u.x, u.y, 0);
        m.hp = Math.max(1, pctOf(m.maxhp, n));
        m.maxhp = Math.max(m.maxhp, m.hp);
      }
    }
  }

  /** `dmg` to every enemy troop of `team` within `r`, but for `but`. */
  private blast(team: number, x: number, y: number, r: number, dmg: number, but: Entity | null, kind: string): void {
    const e = this.e;
    for (const v of e.units) {
      if (!v.alive || v.team === team || v === but) continue;
      if (dist2(v.x - x, v.y - y) < r * r) e.combat.damage(v, dmg, team, 1);
    }
    e.emit('ring', { x, y, r, kind });
  }
}
