// The healer's turn (D261): before it fights it looks after its own side, mending the most hurt
// friend in reach with each cast and walking to the most hurt one in sight. It carries a fixed
// number of casts; once they are spent it fights like any troop.

import type { Engine } from './engine';
import { dist, dist2 } from './fixed';
import { UNITS, type UnitDef } from './rules';
import type { Unit } from './types';

/** How often (ticks) a healer looks round again for the friend it walks to. */
const LOOK_EVERY = 10;

/** The healers at work (Troops' helper). It keeps no state of its own: the friend a healer is going
 *  to is the troop's (Unit.mate), so it is hashed and snapshotted like the rest. */
export class Medic {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  /** A healer's turn: null when it has no casts left or no one hurt in sight (it fights like any troop);
   *  the healer itself when it stays put (it cast, or the friend it tends is already in reach);
   *  else the friend to walk to. */
  tend(u: Unit, def: UnitDef): Unit | null {
    const e = this.e;
    if (u.casts <= 0) {
      u.mate = 0;
      return null;
    }
    if (u.cd <= 0) {
      const f = this.mostHurt(u, def.range, true);
      if (f) {
        this.mend(u, f, def);
        return u;
      }
    }
    let m = this.friend(u.mate);
    if (!m || (e.tick + u.lane) % LOOK_EVERY === 0) m = this.mostHurt(u, def.seek, false);
    u.mate = m ? m.id : 0;
    if (!m) return null;
    if (dist(m.x - u.x, m.y - u.y) <= this.reach(def, m)) {
      if (Math.abs(m.x - u.x) > 50) u.face = m.x > u.x ? 1 : -1;
      return u;
    }
    return m;
  }

  /** The live, hurt troop with this id, or null. */
  private friend(id: number): Unit | null {
    const f = this.e.live(id);
    return f && f.kind === 'unit' && f.hp < f.maxhp ? f : null;
  }

  /** How close a healer has to be to mend f: its cast range to f's edge. */
  private reach(def: UnitDef, f: Unit): number {
    return def.range + Math.trunc(UNITS[f.type].size / 2);
  }

  /** The friend (not the healer itself) missing the most hp within `r` of u, or null: the front's
   *  big troops before the chaff, which is what keeps a line standing. With `edge` the reach is to
   *  the friend's edge, as for a cast; `but` leaves these out; ties go to the first in the troop list. */
  private mostHurt(u: Unit, r: number, edge: boolean, but: readonly Unit[] = []): Unit | null {
    const e = this.e;
    let best: Unit | null = null, lack = 0;
    for (const f of e.units) {
      if (!f.alive || f.team !== u.team || f === u || f.hp >= f.maxhp || but.includes(f)) continue;
      const rr = edge ? r + Math.trunc(UNITS[f.type].size / 2) : r;
      if (dist2(f.x - u.x, f.y - u.y) >= rr * rr) continue;
      const l = f.maxhp - f.hp;
      if (l > lack) {
        lack = l;
        best = f;
      }
    }
    return best;
  }

  /** One cast at f, and with the trait (traitWork.ts) at the next most hurt in reach as well. */
  private mend(u: Unit, f: Unit, def: UnitDef): void {
    const e = this.e;
    u.casts--;
    this.give(u, f);
    const had = [f];
    for (let n = e.traits.shared(u); n > 0; n--) {
      const g = this.mostHurt(u, def.range, true, had);
      if (!g) break;
      this.give(u, g);
      had.push(g);
    }
    u.cd = def.rate;
    u.lungeT = e.tick;
    u.mate = f.id;
    if (Math.abs(f.x - u.x) > 50) u.face = f.x > u.x ? 1 : -1;
  }

  /** f gets the healer's `heal` (its side's: SidePower) hp back, never above its full. */
  private give(u: Unit, f: Unit): void {
    const e = this.e;
    const amount = Math.min(e.power.unitHeal(u), f.maxhp - f.hp);
    f.hp += amount;
    e.emit('heal', { team: u.team, id: f.id, x: f.x, y: f.y, amount, sx: u.x, sy: u.y });
  }
}
