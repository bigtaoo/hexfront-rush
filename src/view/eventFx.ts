// What the field shows for one sim event, out of renderer.ts: particles and picture effects, the
// floating words, damage numbers and the coins of a payout. The income of a tick is pooled here and
// said once per frame (`flush`), and the float layout's room is found here (floatLayout.ts). Sound
// and the UI's flow stay in the app (events.ts); the castle's off-screen cue is only raised here and
// taken by it.

import { T } from '../shared/i18n';
import type { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { PROJ, TEAM_BLUE } from '../sim/rules';
import type { Building, BurstKind, SimEvent } from '../sim/types';
import type { Camera } from './camera';
import type { CastleEdge } from './castleEdge';
import { floatBox, type EffectLayer } from './effects';
import { placeFloat, textW, type FloatBox, type LiveBox } from './floatLayout';
import type { Juice } from './frame';
import { emitFx } from './fx';
import type { FxName } from './fxPresets';
import { dmgLook, type Overlays, type QueuedDmg } from './overlays';
import { kickShake } from './shake';
import { COL, teamLight } from './viewConst';

/** The flat dots still left on a 'burst' event. A guard, a troop and a building falling are the
 *  picture particles of their own events now (guardDown, unitDown, bldDown: D138), so they are
 *  null here and their burst draws nothing. The sim names only the occasion (types.ts BurstKind)
 *  and the colour is picked here: gold, and a claimed tile in its new owner's colour. */
const BURST_COL: Record<BurstKind, ((team: number) => string) | null> = {
  guard: null,
  unit: null,
  rubble: null,
  gold: () => COL.coin,
  claim: teamLight,
};
/** What a projectile's landing looks like, by what it was (sim 'hit' carries the kind). */
const HIT_FX: Record<string, FxName> = {
  arrow: 'hitSpark', bolt: 'hitSpark', tower: 'hitTower', stone: 'hitStone', orb: 'hitOrb', fire: 'hitFire',
  zap: 'hitZap', // the healer's cast (D261): no missile, so the sim names it itself
};

/** The splash ring by what made it: the drake's fire, a tower's bolt (D271), a trait (D480: the ogre's
 *  sweep, the colossus' fall, the flames a drake gets up in), else the adept's gold. */
const RING_FX: Record<string, FxName> = {
  fire: 'splashFire', tower: 'splashTower', sweep: 'splashSweep', fall: 'splashFall', rise: 'splashRise',
};

/** How far over a shield's feet its board is held, view units (D606). */
const SHIELD_UP = 0.5;

/** How much gold one flying coin stands for, and the most a single payout ever sends. Seven mines
 *  used to send a coin each; the stream now carries the weight of the whole tick instead. */
const COIN_PER = 25, COIN_MAX = 8;

/** The income of one tick: the total, and the mine that paid most of it, which is where it is said
 *  from. 矿脉涌动 is called out when any mine was surging, at the steepest rate of them. */
interface Income {
  x: number;
  y: number;
  best: number;
  total: number;
  surge: number;
}

export class EventFx {
  private income: Income | null = null;
  /** The surge rate last called out (a payout says it only when it changes). */
  private lastSurge = 0;
  /** A hit on the local castle off screen asked for its cue (events.ts plays it). */
  private castleCue = false;
  /** The labels up now, gathered afresh for each placement into the one array. */
  private readonly live: LiveBox[] = [];
  /** The castles' ids, read off the engine's buildings when it hands over a new list (a new match,
   *  or a snapshot restored): a damage event looked its target up with a linear `find` over every
   *  building, on every hit. Castles are only ever placed as a match is set up (engine.ts), so the
   *  buildings raised and razed during play never change this set, whatever they do to the count. */
  private readonly baseIds = new Set<number>();
  private bldList: readonly Building[] | null = null;
  /** A waiting damage number's placement (overlays.ts flushQueue), made once and not every frame. */
  readonly placeQueued = (id: number, q: QueuedDmg): boolean => this.placeDmg(id, q.x, q.y, q.v);

  constructor(
    private readonly cam: Camera,
    private readonly juice: Juice,
    private readonly effects: EffectLayer,
    private readonly overlays: Overlays,
    private readonly castleEdge: CastleEdge,
  ) {}

  reset(): void {
    this.income = null;
    this.lastSurge = 0;
    this.castleCue = false;
  }

  /** Whether a hit on the local castle since the last call wants its cue sound (and clears it). */
  takeCastleCue(): boolean {
    const c = this.castleCue;
    this.castleCue = false;
    return c;
  }

  /** `n` coins fly from a view point to the gold pill. */
  coinFly(x: number, y: number, n: number): void {
    const cam = this.cam;
    this.overlays.coinFly(cam.ox + x * cam.scale, cam.oy + y * cam.scale, n);
  }

  /** The income pooled since the last frame, said once: no number (the castle pays every 3 s and
   *  the gold pill already counts it up as the coins land, so a "+20" over it every 3 s was the
   *  busiest label on the board saying the least). A surge is still called out, once, when it
   *  starts or changes rate: the outlet has to be seen. */
  flush(): void {
    const k = this.income;
    if (!k) return;
    this.income = null;
    if (k.surge > 0 && k.surge !== this.lastSurge) this.floater(k.x, k.y - 0.9, `+${k.surge}%`, COL.surge, 2);
    this.lastSurge = k.surge;
    // one stream, its weight told by how many coins are in it rather than by how many mines paid
    this.coinFly(k.x, k.y, Math.max(1, Math.min(COIN_MAX, Math.round(k.total / COIN_PER))));
    emitFx('glint', k.x, k.y); // the mine that paid catches the light
  }

  /** Floats a word at a view point, wherever the float layout finds it room (or nowhere). */
  floater(x: number, y: number, text: string, color: string, pri = 2): void {
    const b = floatBox(text);
    const at = this.placeLabel({ x, y, w: b.w, h: b.h, pri, key: text });
    if (at !== null) this.effects.floater(x, y + at, text, color, pri);
  }

  /** Finds `nb` room among the labels up now: the shift to draw it at (view units), or null when it
   *  is merged into the same words already up or gives way. `step` 0 keeps it where it is; `self`:
   *  the target a damage number is for. */
  private placeLabel(nb: FloatBox, step?: number, self?: number): number | null {
    const live = this.live;
    live.length = 0;
    this.effects.floatBoxes(live);
    this.overlays.floatBoxes(live, this.cam.scale, self);
    const r = placeFloat(nb, live, step);
    live.length = 0;
    if (r.kind === 'merge') r.into.refresh();
    if (r.kind !== 'place') return null;
    for (const b of r.evict) b.evict();
    return r.dy;
  }

  /** Room for a damage number of `v` for target `id` at view point (x, y). It stays on its own tile
   *  (overlays.ts dmgLook), so it is never shifted up into the row above: it has its place or not. */
  private placeDmg(id: number, x: number, y: number, v: number): boolean {
    const look = dmgLook(0, this.cam.scale), h = look.px / this.cam.scale;
    return this.placeLabel({ x, y: y - look.lift, w: textW(String(Math.round(v)), h), h, pri: 1 }, 0, id) !== null;
  }

  /** Whether building `id` of `eng` is a castle. */
  private isBase(eng: Engine, id: number): boolean {
    if (eng.blds !== this.bldList) {
      this.baseIds.clear();
      for (const b of eng.blds) if (b.type === 'base') this.baseIds.add(b.id);
      this.bldList = eng.blds;
    }
    return this.baseIds.has(id);
  }

  /** Visual reaction to one sim event of `eng`, seen from `local`'s side; `wall`: the renderer's
   *  wall clock, for the castle cue's throttle. */
  on(e: SimEvent, eng: Engine | null, local: number, wall: number): void {
    const mine = e.team === local;
    const p = e.x !== undefined && e.y !== undefined ? this.cam.view(e.x, e.y) : null;
    const fx = this.effects;
    switch (e.type) {
      case 'burst':
        if (p) {
          const col = BURST_COL[e.burst ?? 'guard'];
          if (col) fx.burst(p.x, p.y, col(e.team ?? TEAM_BLUE), e.n ?? 8);
        }
        break;
      // a splash lies on the ground and is centred where the sim measured its reach, the target's
      // feet (D140), so it is drawn there unlifted on both sides; the hit flash is at the shot's end,
      // aimDy over the target, which camera.liftX/liftY keep above the body on the red side and on a
      // board turned on its side too (D139, D186)
      case 'ring': // a splash: the ring ends as wide as what it reached
        if (p) emitFx(RING_FX[e.kind ?? ''] ?? 'splash', p.x, p.y, { scale: (e.r ?? 0) / FP / 0.5 });
        break;
      case 'hit':
        if (!p) break;
        // a stopped blow is told at the shield's feet, with no height in its y: up to the shield itself
        if (e.kind === 'block') emitFx('hitBlock', p.x, p.y - SHIELD_UP);
        else emitFx(HIT_FX[e.kind ?? ''] ?? 'hitSpark', p.x + this.cam.liftX(PROJ.aimDy), p.y + this.cam.liftY(PROJ.aimDy));
        break;
      case 'melee':
        // the ram (D262) takes a wall apart in bigger pieces than an axe does
        if (p) emitFx(e.kind === 'bld' ? 'meleeBld' : 'melee', p.x, p.y, e.unit === 'breaker' ? { scale: 1.5 } : undefined);
        break;
      case 'heal':
        if (p) emitFx('heal', p.x, p.y);
        break;
      case 'unitDown':
        if (p) emitFx('fall', p.x, p.y);
        break;
      case 'dmg': {
        if (!p) break;
        const id = e.id ?? 0, amt = e.amount ?? 0, col = mine ? COL.hurt : '#ffffff';
        // it adds to its target's number up now, or to the one waiting for room; else it takes its
        // place, or waits for one (overlays.ts QueuedDmg) rather than going unseen
        const ov = this.overlays;
        if (ov.merging(id) || (!ov.queued(id) && this.placeDmg(id, p.x, p.y, amt))) ov.damageNumber(id, p.x, p.y, amt, col);
        else ov.enqueue(id, p.x, p.y, amt, col);
        if (mine && eng && this.isBase(eng, id)) {
          if (this.castleEdge.hit(this.cam, p.x, p.y, wall)) this.castleCue = true;
        }
        break;
      }
      case 'income':
        // One event per mine, all on the same tick: a board with seven mines threw seven green
        // numbers and seven streams of coins at once, every one of them saying what the gold pill
        // was already saying, and the player had to add them up to learn the one thing that
        // mattered. They are pooled here and said once in `flush`.
        if (mine && p) this.pool(p.x, p.y, e.amount ?? 0, e.surge ?? 0);
        break;
      case 'mapEvent':
        if (!p) break;
        // what was under the card, now that the sim has said (offers.ts: the flip itself looks the same for all)
        if (e.kind === 'chest' || e.kind === 'hoard') emitFx('treasure', p.x, p.y, { scale: e.kind === 'hoard' ? 1.2 : 1 });
        else if (e.kind === 'camp' || e.kind === 'warband') emitFx('camp', p.x, p.y, { team: e.team });
        if (!mine) this.floater(p.x, p.y - 0.6, T('ev_taken'), COL.hurt);
        else if (e.gold) {
          this.floater(p.x, p.y - 0.6, T('ev_gold', { g: e.gold }), COL.coin);
          this.coinFly(p.x, p.y, e.gold >= 100 ? 9 : 5);
        }
        break;
      case 'quest':
        if (mine && p) this.coinFly(p.x, p.y, 6);
        break;
      case 'mysteryNothing':
        if (p) emitFx('nothing', p.x, p.y);
        if (mine && p) this.floater(p.x, p.y - 0.6, T('nothing'), '#e5e7eb');
        break;
      case 'mysteryWin':
        if (p) emitFx('mysteryWin', p.x, p.y);
        if (p && e.kind === 'barracks') emitFx('built', p.x, p.y, { team: e.team }); // and a barracks stood up
        break;
      case 'built':
      case 'barracks':
        if (p) emitFx('built', p.x, p.y, { team: e.team });
        break;
      case 'bldDown':
        if (p) {
          const cam = this.cam;
          this.juice.shake = kickShake(this.juice.shake, mine ? 0.75 : 0.55, cam, cam.ox + p.x * cam.scale, cam.oy + p.y * cam.scale);
          emitFx('collapse', p.x, p.y, { scale: e.kind === 'base' ? 1.5 : 1 });
        }
        break;
      case 'guardDown':
        if (p) {
          emitFx('fall', p.x, p.y, { scale: 1.4 });
          this.floater(p.x, p.y - 0.8, T(mine ? 'guardDown' : 'guardBeaten'), mine ? COL.hurt : COL.coin, 3);
        }
        break;
      case 'guardBack':
        if (mine && p) this.floater(p.x, p.y - 0.8, T('guardBack'), '#bbf7d0');
        break;
      default: // the calls are banners (app/events.ts); a shot and a new troop show as themselves
        break;
    }
  }

  /** One mine's payout into this tick's pool. */
  private pool(x: number, y: number, amt: number, surge: number): void {
    const k = this.income;
    if (!k) {
      this.income = { x, y, best: amt, total: amt, surge };
      return;
    }
    k.total += amt;
    k.surge = Math.max(k.surge, surge);
    if (amt > k.best) {
      k.best = amt;
      k.x = x;
      k.y = y;
    }
  }
}
