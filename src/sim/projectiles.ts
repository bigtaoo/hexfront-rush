// The missiles in flight: arrows, bolts, shells and the tower's shots, each homing on its target
// until it lands, and the splash some of them make.

import type { Engine } from './engine';
import { dist, dist2, muldiv } from './fixed';
import { enemyOf, PROJ } from './rules';

/** The missiles in flight (Engine.projectiles). The missiles are the engine's state (Engine.projs);
 *  this keeps none of its own. */
export class Projectiles {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  update(): void {
    const e = this.e;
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
        if (tg) e.combat.damage(tg, p.dmg, p.team, p.bm);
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
            e.combat.damage(g, Math.trunc(p.dmg / 2), p.team, 1);
          }
          for (const v of e.units) {
            if (!v.alive || v.team === p.team || v === tg) continue;
            if (dist2(v.x - cx, v.y - cy) < r2) e.combat.damage(v, Math.trunc(p.dmg / 2), p.team, 1);
          }
          e.emit('ring', { x: cx, y: cy, r: p.splash, kind: p.kind });
        }
        if (p.bounce) e.traits.bounce(p, tg, p.tx, p.ty + PROJ.aimDy);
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
}
