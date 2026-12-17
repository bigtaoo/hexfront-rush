// Everything that stands on the field, sorted by view y so lower things cover higher ones:
// obstacles, rubble, map events, troops and the two castle guards, over the buildings and the
// walled yards they stand in (buildingView.ts). Bodies are the drawn pictures (art.ts) standing
// on their foot; timers, bars and shadows are Graphics. Each view keeps its objects between
// frames, is hidden while off screen and is destroyed when its entity is gone.

import { Container } from 'pixi.js';
import type { Engine } from '../sim/engine';
import type { Unit } from '../sim/types';
import { FP, TICK_RATE } from '../sim/fixed';
import { LUNGE_TICKS, TEAM_BLUE, TEAMS, UNITS } from '../sim/rules';
import { artSprite, atlas, TILE_FOOT } from './art';
import { BIRTH_MAX, BirthFx, unitAge } from './birth';
import { GuardView } from './guardView';
import { BuildingView } from './buildingView';
import { EventView } from './eventView';
import { WallLayer } from './wallLayer';
import { obstacleGroup } from './obstacleView';
import type { Camera } from './camera';
import { inView, type Frame } from './frame';
import { type UnitLook, UnitView } from './unitView';
import { DEATH_S, screenVy, turnedFace, walkPhase } from './gait';
import type { Pt } from './viewConst';
import { DepthBands } from './depthBands';
import { mergeStep, Squads } from './squads';

/** Bands of depth over the board's height (depthBands.ts). */
const BANDS = 12;

export class SpriteLayer {
  /** The bands of depth (depthBands.ts), drawn in order; the pieces are in the bands. */
  readonly root = new Container();
  /** The pieces' draw order, by the foot's y: in bands of depth, each its own render group, and in
   *  a band by rank, changed only when one passes another. */
  private readonly depth = new DepthBands(this.root);
  private obst: (Container | null)[] = [];
  private rubble: (Container | null)[] = [];
  private events: (EventView | null)[] = [];
  private blds = new Map<number, BuildingView>();
  private units = new Map<number, UnitView>();
  private guards: (GuardView | null)[] = [null, null, null];
  private walls = new WallLayer();
  /** Troops of a kind on one tile, drawn as one (squads.ts, D215). */
  private readonly squads = new Squads();
  /** The lights that carry newborn troops out of their barracks; the renderer hangs its two
   *  containers either side of this layer. */
  readonly birth = new BirthFx();
  private frame = 0;
  /** A troop's and its barracks' view points, refilled for each one drawn (D189). */
  private readonly at: Pt = { x: 0, y: 0 };
  private readonly door: Pt = { x: 0, y: 0 };
  /** One troop's look, filled in afresh for each troop drawn. A single object kept between frames
   *  rather than a literal per troop per frame; UnitView reads it and keeps nothing. */
  private readonly look: UnitLook = {
    type: 'militia', team: 0, s: 1, face: 1, lunge: false, bob: 0, step: 0, phase: -1, age: 0,
    ranged: false, cd: 0,
    flash: 0, hp: 1, hit: 0, own: false, id: 0, rarity: 0, time: 0,
  };

  /** New match or new side: the static obstacles, and nothing else yet. */
  build(eng: Engine, cam: Camera): void {
    this.clear();
    this.walls.build(eng, cam);
    this.depth.size(SpriteLayer.bandDepth(cam));
    this.squads.size(eng.tiles.length);
    this.depth.put(this.walls.g, -1e9);
    this.obst = eng.tiles.map((t) => {
      if (!t.obst) return null;
      // a tree tile is a little grove, not one tree (obstacleView.ts)
      const g = obstacleGroup(t, eng.themeKey);
      const v = cam.tv[t.i]!;
      g.position.set(v.x, v.y);
      this.depth.put(g, v.y);
      return g;
    });
    this.rubble = eng.tiles.map(() => null);
    this.events = eng.tiles.map(() => null);
  }

  private clear(): void {
    this.walls.g.removeFromParent();
    this.depth.clear();
    this.blds.clear();
    this.units.clear();
    this.guards = [null, null, null];
    this.birth.reset();
    this.obst = [];
    this.rubble = [];
    this.events = [];
  }

  /** The depth one band holds: the board's height in a dozen bands, a row or two each. */
  private static bandDepth(cam: Camera): number {
    let lo = Infinity, hi = -Infinity;
    for (const v of cam.tv) {
      if (v.y < lo) lo = v.y;
      if (v.y > hi) hi = v.y;
    }
    return hi > lo ? (hi - lo) / BANDS : 1;
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam, vis = f.vis;
    const n = ++this.frame, look = this.look;
    this.birth.begin(f.dt);
    this.walls.update(eng);
    // indexed loops over the board's pieces: `for...of` made an iterator result per piece per frame
    // in this function's optimised code, about 60 KB a second (D200)
    const tiles = eng.tiles, blds = eng.blds, units = eng.units;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]!;
      const v = cam.tv[t.i]!;
      const on = inView(vis, v.x, v.y);
      const ob = this.obst[t.i];
      if (ob) ob.visible = on;
      // rubble where a building fell and nothing stands
      const showRubble = !t.obst && !t.bld && !!t.rubble;
      let rb = this.rubble[t.i];
      if (showRubble && !rb) {
        rb = this.rubble[t.i] = new Container();
        rb.addChild(artSprite(atlas.rubbleTex(), TILE_FOOT - 0.08, t.i % 2 ? -1 : 1));
        rb.position.set(v.x, v.y);
        this.depth.put(rb, v.y - 0.1);
      } else if (!showRubble && rb) {
        this.depth.drop(rb);
        rb.destroy({ children: true });
        rb = this.rubble[t.i] = null;
      }
      if (rb) rb.visible = on;
      // a map event waits until its tile's card is flipped
      const ev = t.bld ? 0 : t.event;
      let evv = this.events[t.i];
      if (evv && evv.ev !== ev) {
        this.depth.drop(evv.root);
        evv.root.destroy({ children: true });
        evv = this.events[t.i] = null;
      }
      if (ev && !evv) {
        evv = this.events[t.i] = new EventView(ev);
        this.depth.put(evv.root, v.y + 0.01);
      }
      if (evv) {
        evv.root.visible = on;
        if (on) evv.update(t.i, f.time, v.x, v.y, (eng.team[f.local]?.offers[t.i] ?? -1) >= 0);
      }
    }
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i]!;
      if (!b.alive) continue;
      let bv = this.blds.get(b.id);
      if (!bv) {
        bv = new BuildingView(b);
        const v = cam.tv[b.tile]!;
        bv.root.position.set(v.x, v.y);
        this.depth.put(bv.root, v.y);
        this.blds.set(b.id, bv);
      }
      bv.seen = n;
      const v = cam.tv[b.tile]!;
      bv.root.visible = inView(vis, v.x, v.y);
      if (bv.root.visible) {
        bv.update(b, f);
        this.birth.gather(b, v, f);
      }
    }
    // forEach, not for-of over the entries: that made an [id, view] pair for every piece every
    // frame (D189); deleting the entry being visited is allowed
    this.blds.forEach((bv, id, all) => {
      if (bv.seen === n) return;
      this.depth.drop(bv.root);
      bv.root.destroy({ children: true });
      all.delete(id);
    });
    const squads = this.squads, dt = f.dt, zoom = cam.scale;
    squads.count(units, eng.tick);
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      if (!u.alive) continue;
      let uv = this.units.get(u.id);
      if (!uv) {
        // into a band once it is first drawn: until then it is nowhere
        uv = new UnitView();
        this.units.set(u.id, uv);
      }
      uv.seen = n;
      const p = cam.lerpPos(u, f.alpha, this.at);
      // shown only once it is known to be drawn: shown here and hidden again below for a newborn
      // still in its light, every frame, was two changes to the board's draw list a frame (D189)
      if (!inView(vis, p.x, p.y)) {
        uv.root.visible = false;
        continue;
      }
      uv.root.position.set(p.x, p.y);
      this.depth.put(uv.root, p.y);
      const def = UNITS[u.type];
      const moving = u.x !== u.px || u.y !== u.py;
      const ph = moving ? walkPhase(f.time + u.id * 0.37, def.speed) : -1;
      const step = moving ? Math.sin(ph * 2 * Math.PI) : 0;
      // a troop standing still used to stand perfectly still, which read as a model the view had
      // forgotten. The breath is drawn now (unitView.ts idleTag, tools/art3d/pose.py `breathe`);
      // this sine is what a troop with no rendered frames gets instead
      const idle = moving ? 0 : 0.012 * Math.sin(f.time * 1.1 + u.id * 0.7);
      look.type = u.type;
      look.team = u.team;
      look.s = def.size / FP;
      look.face = cam.turned ? this.lyingFace(eng, cam, u, uv, moving) : u.face || (u.team === TEAM_BLUE ? 1 : -1);
      look.lunge = eng.tick - u.lungeT < LUNGE_TICKS;
      look.bob = Math.abs(step) * 0.06 + idle;
      look.step = step;
      look.phase = ph;
      // up the screen is away from us: engine.ts stamps px/py at the top of every tick, so which
      // way a piece is walking in depth is already here and the sim needs no third facing. On
      // the red side the board is drawn upside down, and so is depth (gait.ts screenVy)
      look.vy = screenVy(u.x - u.px, u.y - u.py, cam.flip, cam.turned);
      // a newborn troop is still in the air: birth.ts draws the light carrying it, and hands back
      // the age of the piece itself -- below zero while there is no piece to draw yet
      const age = unitAge(eng.tick, u.bornT, f.alpha);
      // the orb leaves the barracks door, so the fly needs the door. `live`, not `ent`: a barracks
      // that has just been destroyed has no doorway for anything to come out of
      if (age < BIRTH_MAX) {
        const bar = u.bar ? eng.live(u.bar) : null;
        look.age = this.birth.step(u, age, p, bar && cam.view(bar.x, bar.y, this.door));
      } else look.age = age;
      if (look.age < 0) {
        uv.root.visible = false;
        continue;
      }
      uv.root.visible = true;
      // in a squad it fades into its leader, which carries the count; fully faded, it is not
      // drawn and its look is not worked out either
      const part = squads.part(i, u.id);
      uv.merge = mergeStep(uv.merge, part < 0 ? 0 : 1, dt);
      uv.root.alpha = uv.merge;
      if (uv.merge === 0) continue;
      look.ranged = !!def.ranged;
      look.cd = u.cd;
      look.flash = uv.gate.at(eng.tick, u.hitT, f.alpha);
      // a squad's leader carries the squad's bar: its own health alone said nothing about the
      // troops faded into it (D312)
      look.hp = part > 0 ? squads.squadHp(i) : u.hp / u.maxhp;
      look.hit = (eng.tick - (part > 0 ? squads.squadHit(i) : u.hitT)) / TICK_RATE;
      look.own = u.team === f.local;
      look.id = u.id;
      look.rarity = def.rarity;
      look.time = f.time;
      uv.update(look);
      uv.squad(part, u.team, zoom);
    }
    squads.end();
    this.birth.end();
    const time = f.time;
    this.units.forEach((uv, id, all) => {
      if (uv.seen === n) return;
      // fallen (or gone): it tips over where it stood, then goes (not off screen: nobody sees it)
      uv.deadT ??= time;
      const k = (time - uv.deadT) / DEATH_S;
      if (k >= 1 || !uv.root.visible) {
        this.depth.drop(uv.root);
        uv.destroy();
        all.delete(id);
      } else {
        // a troop killed inside a squad leaves it: its fall is seen
        uv.merge = mergeStep(uv.merge, 1, f.dt);
        uv.root.alpha = uv.merge;
        uv.dieFrame(k, uv.face);
      }
    });
    for (const tm of TEAMS) {
      const g = eng.guards[tm]!;
      let gv = this.guards[tm];
      if (g.dead) {
        if (gv) {                       // it goes over where it stood, then waits out of sight
          // the topple is timed, not drawn on demand: `down` runs even while the guard is off
          // screen, or one that fell out of sight would still be standing when the camera
          // arrived and would go over again, long after the sim had it dead
          const live = gv.down(f.time);
          const p = cam.lerpPos(g, f.alpha, this.at);
          gv.root.position.set(p.x, p.y);
          this.depth.put(gv.root, p.y + 0.01);
          gv.root.visible = live && inView(vis, p.x, p.y);
        }
        continue;
      }
      if (!gv) {
        gv = this.guards[tm] = new GuardView();
      }
      const p = cam.lerpPos(g, f.alpha, this.at);
      gv.root.visible = inView(vis, p.x, p.y);
      if (!gv.root.visible) continue;
      gv.root.position.set(p.x, p.y);
      this.depth.put(gv.root, p.y + 0.01);
      gv.update(f, tm);
    }
    this.depth.apply();
  }

  /** A troop's facing on a board lying down (D186): to what it is hitting when in reach of it, as
   *  the sim faces it, else the way it walks on the screen, else as it was -- at first forward,
   *  which lying down is to the right for one side and to the left for the other. */
  private lyingFace(eng: Engine, cam: Camera, u: Unit, uv: UnitView, moving: boolean): number {
    const prev = uv.lying || (cam.stepX(0, u.team === TEAM_BLUE ? -1 : 1) > 0 ? 1 : -1);
    const tg = u.tgt ? eng.live(u.tgt) : null;
    let dx = 0, dy = 0;
    if (tg && Math.hypot(tg.x - u.x, tg.y - u.y) <= UNITS[u.type].range + eng.radiusOf(tg) / 2) {
      dx = tg.x - u.x;
      dy = tg.y - u.y;
    } else if (moving) {
      dx = u.x - u.px;
      dy = u.y - u.py;
    }
    return (uv.lying = turnedFace(prev, cam.stepX(dx, dy), cam.stepY(dx, dy)));
  }

  destroy(): void {
    this.clear();
    this.walls.g.destroy();
    this.birth.destroy();
    this.root.destroy();
  }
}
