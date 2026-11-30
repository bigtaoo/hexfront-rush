// Everything that stands on the field, sorted by view y so lower things cover higher ones:
// obstacles, rubble, map events, troops and the two castle guards, over the buildings and the
// walled yards they stand in (buildingView.ts). Bodies are the drawn pictures (art.ts) standing
// on their foot; timers, bars and shadows are Graphics. Each view keeps its objects between
// frames, is hidden while off screen and is destroyed when its entity is gone.

import { Container, Graphics, Sprite } from 'pixi.js';
import type { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { EVENT_LIST, HIT_FLASH, LUNGE_TICKS, TEAM_BLUE, TEAMS, UNITS } from '../sim/rules';
import { artH, artSprite, eventTex, rubbleTex, TILE_FOOT } from './art';
import { BIRTH_MAX, BirthFx, unitAge } from './birth';
import { GuardView } from './guardView';
import { shadowCtx } from './bodies';
import { BuildingView, WallLayer } from './buildingView';
import { obstacleGroup } from './obstacleView';
import type { Camera } from './camera';
import { inView, type Frame } from './frame';
import { type UnitLook, UnitView } from './unitView';
import { DEATH_S, dotCtx, walkPhase } from './gait';

/** A map event waiting on its tile. On free ground it stands full size; once the local team has a
 *  card on the tile it shrinks to a badge on the card's top right corner (sprites draw above the
 *  cards, so it never hides the card's price). */
class EventView {
  readonly root = new Container();
  private body: Sprite;
  private shadow = new Graphics(shadowCtx(0.45));
  private spark = new Graphics(dotCtx('rgba(255,255,255,0.9)'));
  private top: number;

  constructor(readonly ev: number) {
    const t = eventTex(EVENT_LIST[ev]!.key);
    this.body = artSprite(t, TILE_FOOT);
    this.top = TILE_FOOT - artH(t);
    this.shadow.position.set(0, TILE_FOOT - 0.06);
    this.root.addChild(this.shadow, this.body, this.spark);
  }
  update(i: number, time: number, vx: number, vy: number, badge: boolean): void {
    const bob = Math.sin(time * 3 + i) * 0.04 - 0.04;
    this.root.position.set(badge ? vx + 0.32 : vx, badge ? vy - 0.75 : vy + 0.01);
    this.root.scale.set(badge ? 0.5 : 1);
    this.root.zIndex = vy + 0.01;
    this.shadow.visible = !badge;
    this.body.position.set(0, TILE_FOOT + bob);
    const sp = (Math.sin(time * 5 + i) + 1) / 2;
    this.spark.position.set(0.3, this.top + bob + 0.15);
    this.spark.scale.set(0.05 + sp * 0.04);
  }
}


/** One troop's look, filled in afresh for each troop drawn. A single object kept between frames
 *  rather than a literal per troop per frame; UnitView reads it and keeps nothing. */
const LOOK: UnitLook = {
  type: 'militia', team: 0, s: 1, face: 1, lunge: false, bob: 0, step: 0, phase: -1, age: 0,
  ranged: false, cd: 0,
  flash: 0, hp: 1, own: false, id: 0, rarity: 0, time: 0,
};

/** How often a waiting troop looks round, and for how long. Prime-ish against each other so the
 *  line never glances as one. */
const GLANCE_EVERY = 4.3, GLANCE_S = 0.4;

export class SpriteLayer {
  readonly root = new Container({ sortableChildren: true });
  private obst: (Container | null)[] = [];
  private rubble: (Container | null)[] = [];
  private events: (EventView | null)[] = [];
  private blds = new Map<number, BuildingView>();
  private units = new Map<number, UnitView>();
  private guards: (GuardView | null)[] = [null, null, null];
  private walls = new WallLayer();
  /** The lights that carry newborn troops out of their barracks; the renderer hangs its two
   *  containers either side of this layer. */
  readonly birth = new BirthFx();
  private frame = 0;

  /** New match or new side: the static obstacles, and nothing else yet. */
  build(eng: Engine, cam: Camera): void {
    this.clear();
    this.walls.build(eng, cam);
    this.walls.g.zIndex = -1e9;
    this.root.addChild(this.walls.g);
    this.obst = eng.tiles.map((t) => {
      if (!t.obst) return null;
      // a tree tile is a little grove, not one tree (obstacleView.ts)
      const g = obstacleGroup(t, eng.themeKey);
      const v = cam.tv[t.i]!;
      g.position.set(v.x, v.y);
      g.zIndex = v.y;
      this.root.addChild(g);
      return g;
    });
    this.rubble = eng.tiles.map(() => null);
    this.events = eng.tiles.map(() => null);
  }

  private clear(): void {
    this.root.removeChild(this.walls.g);
    for (const c of this.root.removeChildren()) c.destroy({ children: true });
    this.blds.clear();
    this.units.clear();
    this.guards = [null, null, null];
    this.birth.reset();
    this.obst = [];
    this.rubble = [];
    this.events = [];
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam, vis = f.vis;
    const n = ++this.frame;
    this.birth.begin(f.dt);
    this.walls.update(eng);
    for (const t of eng.tiles) {
      const v = cam.tv[t.i]!;
      const on = inView(vis, v.x, v.y);
      const ob = this.obst[t.i];
      if (ob) ob.visible = on;
      // rubble where a building fell and nothing stands
      const showRubble = !t.obst && !t.bld && !!t.rubble;
      let rb = this.rubble[t.i];
      if (showRubble && !rb) {
        rb = this.rubble[t.i] = new Container();
        rb.addChild(artSprite(rubbleTex(), TILE_FOOT - 0.08, t.i % 2 ? -1 : 1));
        rb.position.set(v.x, v.y);
        rb.zIndex = v.y - 0.1;
        this.root.addChild(rb);
      } else if (!showRubble && rb) {
        rb.destroy({ children: true });
        rb = this.rubble[t.i] = null;
      }
      if (rb) rb.visible = on;
      // a map event waits until its tile's card is flipped
      const ev = t.bld ? 0 : t.event;
      let evv = this.events[t.i];
      if (evv && evv.ev !== ev) {
        evv.root.destroy({ children: true });
        evv = this.events[t.i] = null;
      }
      if (ev && !evv) {
        evv = this.events[t.i] = new EventView(ev);
        this.root.addChild(evv.root);
      }
      if (evv) {
        evv.root.visible = on;
        if (on) evv.update(t.i, f.time, v.x, v.y, (eng.team[f.local]?.offers[t.i] ?? -1) >= 0);
      }
    }
    for (const b of eng.blds) {
      if (!b.alive) continue;
      let bv = this.blds.get(b.id);
      if (!bv) {
        bv = new BuildingView(b);
        const v = cam.tv[b.tile]!;
        bv.root.position.set(v.x, v.y);
        bv.root.zIndex = v.y;
        this.blds.set(b.id, bv);
        this.root.addChild(bv.root);
      }
      bv.seen = n;
      const v = cam.tv[b.tile]!;
      bv.root.visible = inView(vis, v.x, v.y);
      if (bv.root.visible) {
        bv.update(b, f);
        this.birth.gather(b, v, f);
      }
    }
    for (const [id, bv] of this.blds) {
      if (bv.seen === n) continue;
      bv.root.destroy({ children: true });
      this.blds.delete(id);
    }
    for (const u of eng.units) {
      if (!u.alive) continue;
      let uv = this.units.get(u.id);
      if (!uv) {
        uv = new UnitView();
        this.units.set(u.id, uv);
        this.root.addChild(uv.root);
      }
      uv.seen = n;
      const p = cam.lerpPos(u, f.alpha);
      const on = inView(vis, p.x, p.y);
      uv.root.visible = on;
      if (!on) continue;
      uv.root.position.set(p.x, p.y);
      uv.root.zIndex = p.y;
      const def = UNITS[u.type];
      const moving = u.x !== u.px || u.y !== u.py;
      const ph = moving ? walkPhase(f.time + u.id * 0.37, def.speed) : -1;
      const step = moving ? Math.sin(ph * 2 * Math.PI) : 0;
      // a troop waiting for the wave used to stand perfectly still, which read as a model the view
      // had forgotten rather than a soldier waiting. The breath is drawn now (unitView.ts idleTag,
      // tools/art3d/pose.py `breathe`); this sine is what a troop with no rendered frames gets
      // instead, and the glance turns it round now and then on frames that are already in the atlas
      const idle = moving ? 0 : 0.012 * Math.sin(f.time * 1.1 + u.id * 0.7);
      const glance = u.hold && !moving && (f.time + u.id * 1.37) % GLANCE_EVERY < GLANCE_S;
      LOOK.type = u.type;
      LOOK.team = u.team;
      LOOK.s = def.size / FP;
      LOOK.face = (u.face || (u.team === TEAM_BLUE ? 1 : -1)) * (glance ? -1 : 1);
      LOOK.lunge = eng.tick - u.lungeT < LUNGE_TICKS;
      LOOK.bob = Math.abs(step) * 0.06 + idle;
      LOOK.step = step;
      LOOK.phase = ph;
      // up the board is away from us: engine.ts stamps px/py at the top of every tick, so which
      // way a piece is walking in depth is already here and the sim needs no third facing
      const dy = u.y - u.py, dd = Math.hypot(u.x - u.px, dy);
      LOOK.vy = dd > 0 ? dy / dd : 0;
      // a newborn troop is still in the air: birth.ts draws the light carrying it, and hands back
      // the age of the piece itself -- below zero while there is no piece to draw yet
      const age = unitAge(eng.tick, u.bornT, f.alpha);
      // the orb leaves the barracks door, so the fly needs the door. `live`, not `ent`: a barracks
      // that has just been destroyed has no doorway for anything to come out of
      const bar = u.bar ? eng.live(u.bar) : null;
      LOOK.age = age < BIRTH_MAX ? this.birth.step(u, age, p, bar && cam.view(bar.x, bar.y)) : age;
      if (LOOK.age < 0) {
        uv.root.visible = false;
        continue;
      }
      LOOK.ranged = !!def.ranged;
      LOOK.cd = u.cd;
      LOOK.flash = Math.max(0, HIT_FLASH - (eng.tick - u.hitT)) / HIT_FLASH;
      LOOK.hp = u.hp / u.maxhp;
      LOOK.own = u.team === f.local;
      LOOK.id = u.id;
      LOOK.rarity = def.rarity;
      LOOK.time = f.time;
      uv.update(LOOK);
    }
    for (const [id, uv] of this.units) {
      if (uv.seen === n) continue;
      // fallen (or gone): it tips over where it stood, then goes (not off screen: nobody sees it)
      uv.deadT ??= f.time;
      const k = (f.time - uv.deadT) / DEATH_S;
      if (k >= 1 || !uv.root.visible) {
        uv.destroy();
        this.units.delete(id);
      } else uv.dieFrame(k, uv.face);
    }
    for (const tm of TEAMS) {
      const g = eng.guards[tm]!;
      let gv = this.guards[tm];
      if (g.dead) {
        if (gv) {                       // it goes over where it stood, then waits out of sight
          // the topple is timed, not drawn on demand: `down` runs even while the guard is off
          // screen, or one that fell out of sight would still be standing when the camera
          // arrived and would go over again, long after the sim had it dead
          const live = gv.down(f.time);
          const p = cam.lerpPos(g, f.alpha);
          gv.root.position.set(p.x, p.y);
          gv.root.zIndex = p.y + 0.01;
          gv.root.visible = live && inView(vis, p.x, p.y);
        }
        continue;
      }
      if (!gv) {
        gv = this.guards[tm] = new GuardView();
        this.root.addChild(gv.root);
      }
      const p = cam.lerpPos(g, f.alpha);
      gv.root.visible = inView(vis, p.x, p.y);
      if (!gv.root.visible) continue;
      gv.root.position.set(p.x, p.y);
      gv.root.zIndex = p.y + 0.01;
      gv.update(f, tm);
    }
  }

  destroy(): void {
    this.clear();
    this.walls.g.destroy();
    this.birth.destroy();
    this.root.destroy();
  }
}
