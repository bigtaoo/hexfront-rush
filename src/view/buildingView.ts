// The buildings on the field and the ground they stand on: a building's picture, its pop-in, hit
// flash and badge (the disc at its foot that shows what it makes and how far along it is), plus
// the paved yard / low stone walls that mark out every tile with a building. Split out of
// sprites.ts, which draws everything else that stands on the field and keeps the y-sorting.
//
// Only WallLayer and BuildingView leave this file; the badge is private to it.

import { Container, Graphics, type Mesh, Sprite, Texture } from 'pixi.js';
import type { Engine } from '../sim/engine';
import { TICK_RATE, ticks } from '../sim/fixed';
import { BUILD, UNITS } from '../sim/rules';
import type { Building } from '../sim/types';
import { BIRTH } from './birth';
import { CART, cartTip } from './bldCart';
import { DOOR, doorHeld, doorOpen, partFrame } from './bldDoor';
import { FlagPicture, flagsOf, heldCrouch, PAY_SPOT, payHop, PUSH_S, shotHop, trainHop } from './bldIdle';
import { SMOKE, smokeGap, smokeLevel } from './bldSmoke';
import { artH, artSprite, artW, buildingTex, castSprite, setCast, PPU, tex, TILE_FOOT, unitTex } from './art';
import { Marks, shadowCtx } from './bodies';
import type { Camera } from './camera';
import type { Frame } from './frame';
import { emitFx, fxAmbient } from './fx';
import { hitFlash, showFlash } from './hitFlash';
import { type Live, liveGraphics, Pen, sharedCtx } from './pen';
import { LOOK_B } from './lookB';
import { COL, RARITY_COLOR, SQUASH } from './viewConst';

/** Part way from one hex colour to another, for a ring that warms as its work finishes. */
function mix(a: string, b: string, k: number): string {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  let out = 0;
  for (let sh = 0; sh <= 16; sh += 8) {
    const c = Math.round(((x >> sh) & 255) + (((y >> sh) & 255) - ((x >> sh) & 255)) * k);
    out |= c << sh;
  }
  return `#${out.toString(16).padStart(6, '0')}`;
}

/** A built mine's or barracks' badge: a dark disc at the building's foot showing what it makes (a
 *  coin, or the troop it trains) inside a ring that fills toward the next coin or troop. The badge
 *  and the full-colour picture are what tell a building from an offer's flat symbol (offers.ts). */
const BADGE_Y = LOOK_B ? 0.24 : 0.2;
export const BADGE_R = LOOK_B ? 0.2 : 0.27;
/** Where the badge sits on a castle, out from the middle (view units). Nothing wears its badge
 *  centred at its feet any more, because nothing has bare ground there. The castle: it is the
 *  widest picture on the board and its gate -- the one part of it the eye reads as a door, and
 *  what the whole sprite is built around -- sits exactly where the middle lands, so the coin and
 *  its ring were stamped on the arch. It moves out to the castle's right-hand foot, onto plain
 *  wall. It stays well inside the tile (0.45 + the badge's 0.26 against a half-width of 0.87), so
 *  it never covers a neighbouring tile's offer. */
const BADGE_X_BASE = 0.45;
/** Where it sits on a mine. The mine's cart stands at its feet, right where a centred badge went,
 *  and the badge hid all of it -- the cart that tips out when the mine pays (D146) as well. It moves
 *  out to the mine's right-hand foot, clear of the cart even tipped all the way (the frames' boxes
 *  measured in buildingView.test.ts); the mine is narrower than the castle, so it goes a little
 *  further out, and still stays inside its tile (0.5 + 0.26 against 0.87). */
const BADGE_X_MINE = 0.5;
/** Where it sits on a barracks. The barracks' door is at its feet, a little left of the middle, and
 *  a centred badge covered the door's lower half -- the half that swings when a troop comes out
 *  (D145), so the door seemed to open from nowhere. It moves out to the right-hand foot like the
 *  castle's, clear of the door open or shut on all four tiers (measured in buildingView.test.ts). */
const BADGE_X_BARRACKS = 0.45;
const BADGE_X: Record<string, number> = { base: BADGE_X_BASE, mine: BADGE_X_MINE, barracks: BADGE_X_BARRACKS };
/** No tick: a barracks whose troop is not waiting at the cap. */
const NO_TICK = -2e9;

/** Where a building's badge, and the ring around it, are drawn (view units from its foot). */
export function badgeSpot(type: string): { x: number; y: number } {
  return { x: BADGE_X[type] ?? 0, y: BADGE_Y };
}
/** How big a building's picture is drawn (view units; a tile is 1.73 wide, rows are 1.5 apart).
 *  Fitting every picture into one box, as looka does, made the board a wall of same-sized blocks
 *  and inverted the models' own hierarchy: the castle is modelled widest but carries a flag, so
 *  fitting it by total height shrank it below a one-room hut. lookB instead draws the whole cast
 *  at one scale (BLD_K) and only clips the outliers, with the castle allowed its own, larger box.
 *  BLD_H is geometry, not taste: a picture of height H tops out at TILE_FOOT - H, and the card on
 *  the up-diagonal neighbour reaches down to -ROW + CARD_BOX.bottom, so anything taller climbs
 *  into the card one row up. See buildingView.test.ts.
 *
 *  AND THE WHOLE CAST TAKES THE BOARD'S FORESHORTENING (viewConst SQUASH, D126). The rows moved
 *  13% closer together; a picture that kept its height would be 15% bigger relative to the cell it
 *  stands in than the one that was already called too big, and it would reach into the card above.
 *  Scaling the cast by the same number keeps every picture exactly the size it was ON ITS TILE --
 *  the hierarchy inside the cast and the clearance over the card both come out where they were.
 *  It is a uniform scale, so it narrows them by the same 13% on a cell that is still 1.73 wide --
 *  the honest cost of this, and the cheaper one: clipping the height alone would leave the four
 *  tall pictures shorter and the three short ones untouched, which is the cast hierarchy BLD_K
 *  exists to protect. Tree crowns keep their own size on purpose (obstacleView CROWN_K): a crown
 *  shrunk here would give back the canopy the squash just bought.
 *
 *  THE CAST HIERARCHY IS NOT SET HERE (D128). Measured against D:/new/ref as a share of the
 *  cell's width, our ordinary buildings already come out SMALLER than the reference's (mine 0.70,
 *  barracks 0.58-0.67 against its 0.80) and only the castle stands over it (0.96). What was wrong
 *  was the troop, drawn as tall as the castle; it came down instead (lookB LOOKB_UNIT_K 1.3 ->
 *  1.05). Nothing on these constants moved, and nothing on them should move to chase that ratio:
 *  the castle has 4% of headroom left before it reaches the card, and the rest of the cast is
 *  already under the reference. */
const BLD_K = (LOOK_B ? 0.76 : 1) * SQUASH;
const BLD_W = LOOK_B ? 1.3 : 1.35, BLD_H = (LOOK_B ? 1.45 : 1.7) * SQUASH;
/** The castle's own box: it is the one landmark per side and may stand a head above the rest.
 *  It is the one picture that breaks the rule above, and it has to: at this model's proportions
 *  nothing under 1.87 tall still comes out the widest building on its side, so a castle that
 *  cleared the card entirely would be a castle narrower than a barracks. What it may not reach
 *  is the card's face: its top stops 0.11 short of the glyph row one row up, and the price is
 *  drawn in offers.tags, over the buildings (renderer.ts), so only the card's bottom corner
 *  goes behind the wall. buildingView.test.ts holds both of those. */
const BASE_W = LOOK_B ? 1.38 : 1.35, BASE_H = (LOOK_B ? 1.95 : 1.7) * SQUASH;

/** The boxes bldScale clips to, for the geometry tests: the rules live on these constants, not on
 *  whatever the current render of the cast happens to measure. */
export const BLD_BOX = { k: BLD_K, w: BLD_W, h: BLD_H, baseW: BASE_W, baseH: BASE_H } as const;

/** How far down a building's picture is scaled from its modelled size (view units in, factor out).
 *  A building stays inside its own tile: one that spilled onto its neighbours hid their cards. */
export function bldScale(type: string, w: number, h: number): number {
  const base = type === 'base';
  return Math.min(BLD_K, (base ? BASE_W : BLD_W) / w, (base ? BASE_H : BLD_H) / h);
}
const badgeCtx = () => sharedCtx('badge', (p) => {
  p.circle(0, 0, BADGE_R + 0.06, 'rgba(24,18,12,0.88)');
  p.circle(0, 0, BADGE_R - 0.005, '#3a3f46');
});
const badgeCoinCtx = () => sharedCtx('badge|coin', (p) => new Marks(p).coin(0, 0, 0.17));
const portraitMaskCtx = () => sharedCtx('badge|mask', (p) => p.circle(0, 0, BADGE_R - 0.01, '#ffffff'));

function makeBadge(b: Building): Container {
  const c = new Container();
  const at = badgeSpot(b.type);
  c.position.set(at.x, at.y);
  c.addChild(new Graphics(badgeCtx()));
  if (b.type === 'barracks' && b.unit) {
    // the troop's upper body, cut round
    const t = unitTex(b.unit, b.team);
    const sp = new Sprite({ texture: t, anchor: { x: 0.5, y: 0.36 } });
    sp.scale.set((BADGE_R * 2.3) / Math.max(1, t.width, t.height * 0.75));
    const mask = new Graphics(portraitMaskCtx());
    sp.mask = mask;
    c.addChild(mask, sp);
  } else c.addChild(new Graphics(badgeCoinCtx()));
  return c;
}

/** Steps a badge ring fills in (under 1.5 px of arc each on a 3x phone): redrawn only on a new one. */
const RING_STEPS = 96;
/** The badge's ring, filled to k (0..1, clamped by the caller), around that building's badge. */
function badgeRing(p: Pen, type: string, k: number, color: string): void {
  const at = badgeSpot(type);
  if (k > 0.001) p.arc(at.x, at.y, BADGE_R + 0.025, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2, color, 0.055);
}

/** Low stone walls along every edge of a tile with a building on it (an edge two such tiles share
 *  is drawn once): built ground reads as a walled yard, an offer's tile stays open. */
export class WallLayer {
  readonly g = new Graphics();
  private p = new Pen(this.g.context);
  /** The built tiles the walls were drawn for, and how many: compared in place every frame.
   *  The joined string this used to be was an allocation per frame, for all the frames where
   *  nothing was built at all. */
  private built: number[] = [];
  private builtN = -1;
  /** Per tile, each side's neighbour (-1 on the map's rim) and the side's two corners. */
  private sides: { j: number; ax: number; ay: number; bx: number; by: number }[][] = [];

  build(eng: Engine, cam: Camera): void {
    this.builtN = -1;
    this.p.clear();
    const R = 0.97;
    this.sides = eng.tiles.map((t) => {
      const v = cam.tv[t.i]!;
      const out: { j: number; ax: number; ay: number; bx: number; by: number }[] = [];
      for (let k = 0; k < 6; k++) {
        // pointy-top hex: side k faces 60k degrees, between the corners at 60k -/+ 30
        const ang = (60 * k * Math.PI) / 180;
        const mx = v.x + Math.cos(ang) * 1.732, my = v.y + Math.sin(ang) * 1.732 * SQUASH;
        const j = t.nb.find((nb) => {
          const w = cam.tv[nb]!;
          return Math.abs(w.x - mx) < 0.1 && Math.abs(w.y - my) < 0.1;
        }) ?? -1;
        const a0 = ang - Math.PI / 6, a1 = ang + Math.PI / 6;
        out.push({ j, ax: v.x + Math.cos(a0) * R, ay: v.y + Math.sin(a0) * R * SQUASH,
                   bx: v.x + Math.cos(a1) * R, by: v.y + Math.sin(a1) * R * SQUASH });
      }
      return out;
    });
  }

  update(eng: Engine): void {
    let n = 0, same = this.builtN >= 0;
    for (const t of eng.tiles) {
      if (!t.bld) continue;
      if (same && this.built[n] !== t.i) same = false;
      this.built[n++] = t.i;
    }
    if (same && n === this.builtN) return;
    this.builtN = n;
    const segs: number[][] = [];
    for (const t of eng.tiles) {
      if (!t.bld) continue;
      for (const s of this.sides[t.i] ?? []) {
        // Nothing at all on an edge two built tiles share. This used to draw it once (from the
        // higher index of the pair), which walls each tile off inside its own box; the reference
        // (D:/new/ref IMG_3660) walls the PERIMETER of the whole built block and leaves its
        // interior edges bare, so a group of buildings reads as one walled compound. D113.
        if (s.j >= 0 && eng.tiles[s.j]!.bld) continue;
        segs.push([s.ax, s.ay, s.bx, s.by]);
      }
    }
    const p = this.p.clear();
    if (LOOK_B) {
      // lookB: a stone kerb around the built block, standing on the ground it encloses.
      // The kerb is right and it is measured: the reference's build plot (D:/new/ref, IMG_3660) is
      // edged with exactly this -- a near-black outline (34,34,34), a grey face (133,131,128) and a
      // lit top (181..197) -- and it is the strongest piece of structure anywhere on its board.
      //
      // AND THERE IS NO PAVING UNDER IT. Two earlier cuts argued about what colour the paved yard
      // should be -- (236,227,207) at half alpha, then mid grey at 0.46 -- and neither asked
      // whether the reference has one. Zoomed in on IMG_3660 it does not: the ground inside the
      // walls is the plain territory colour, the same red as outside, with the hex grid still
      // running through it. The wash cost two things. It is where our board's near-grey pixels came
      // from -- 4.6% of the board under saturation 0.25 against the reference's 2.5%, and the
      // reference's own forest board has essentially nothing desaturated on it (its 5th percentile
      // of saturation is 0.46) -- and it is a second lid over the one area of ground the player
      // cares most about. What makes the plot a place is the wall, not a stain under it. D113.
      const HB = 0.07;
      for (const s of segs) p.line([s[0]!, s[1]! + HB * 0.5, s[2]!, s[3]! + HB * 0.5], 'rgba(34,34,34,0.9)', 0.22, 'round');
      for (const s of segs) p.line([s[0]!, s[1]! + HB, s[2]!, s[3]! + HB], '#858380', 0.15, 'round');
      for (const s of segs) p.line([s[0]!, s[1]!, s[2]!, s[3]!], '#c5c5c2', 0.13, 'round');
      return;
    }
    const H = 0.06;
    // outline, then the wall's face, then its top, each over all walls so the joins run on
    for (const s of segs) p.line([s[0]!, s[1]! + H * 0.5, s[2]!, s[3]! + H * 0.5], 'rgba(52,44,34,0.85)', 0.19, 'round');
    for (const s of segs) p.line([s[0]!, s[1]! + H, s[2]!, s[3]! + H], '#837d71', 0.12, 'round');
    for (const s of segs) p.line([s[0]!, s[1]!, s[2]!, s[3]!], '#cdc7b8', 0.11, 'round');
  }
}

export class BuildingView {
  readonly root = new Container();
  private pop = new Container();
  /** The contact ellipse, in the old look only: lookB grounds a building with the sprite's own
   *  baked outline and its cast shadow, which is what the reference does (bodies.ts D114). */
  private shadow = LOOK_B ? null : new Graphics(shadowCtx(0.7));
  /** The picture, its shadow and its hit flash: what hops when it pays, trains or shoots (bldIdle.ts).
   *  The badge stays out of it, on the ground. */
  private bob = new Container();
  private body: Sprite | Mesh;
  private flash: Sprite | Mesh;
  /** The picture as a mesh whose flags flutter, when it flies any. */
  private flags: FlagPicture | null = null;
  /** This building's offset in the flags' wave, so no two fly in step. */
  private phase: number;
  /** The tick of the last payout seen, and the timer and tick it was last read at. */
  private paidT = -1e9;
  private lastTimer = -1;
  private seenT = -1;
  /** A barracks: the tick its troop came due at the cap (NO_TICK: not waiting), and how much of
   *  its crouch it held as the last troop left. */
  private fullT = NO_TICK;
  private pushFrom = 1;
  /** The one part of the picture that moves: a barracks' door (bldDoor.ts, D145) or a mine's cart
   *  (bldCart.ts, D146). Its frames (patches laid over the picture, none if the atlas has none), the
   *  sprite that shows them, and which frame it is showing (0: shut or level, the picture itself);
   *  and how open a barracks' door stood as the last troop left. */
  private partTex: Texture[] = [];
  private part: Sprite | null = null;
  partAt = 0;
  private doorFrom = 1;
  /** Where the coins jump from, view units from the tile centre. */
  private paySpot: { x: number; y: number };
  private dyn: Live = liveGraphics();
  /** The ring as last drawn: its RING_STEPS step and colour. */
  private ring = { step: -1, color: '' };
  private hp: Live = liveGraphics();
  /** The hp bar's last reading: hp quantised to 1/1000, -1 while it is whole. */
  private hpQ = -1;
  private hpOwn = false;
  /** Picture top, view units from the tile centre (negative: above). */
  private top: number;
  /** The picture's drawn size (view units), and seconds to its next puff of smoke (bldSmoke.ts). */
  private wide: number;
  private tall: number;
  /** Seconds to the next puff; below 0 while not smoking (the first gap is drawn when it starts). */
  private smokeT = -1;
  seen = 0;

  constructor(b: Building) {
    const t = buildingTex(b.type, b.team, b.rarity || 0);
    const k = bldScale(b.type, artW(t), artH(t));
    const fl = flagsOf(t.label);
    if (fl.length) {
      this.flags = new FlagPicture(t, fl);
      this.body = this.flags.mesh();
      this.flash = this.flags.mesh();
      this.body.position.set(0, TILE_FOOT);
      this.flash.position.set(0, TILE_FOOT);
    } else {
      this.body = artSprite(t, TILE_FOOT);
      this.flash = artSprite(t, TILE_FOOT);
    }
    this.phase = ((b.id * 0.618) % 1) * 7;
    this.body.scale.set(k / PPU);
    this.flash.scale.set(k / PPU);
    this.flash.blendMode = 'add';
    this.top = TILE_FOOT - artH(t) * k;
    this.wide = artW(t) * k;
    this.tall = artH(t) * k;
    this.shadow?.position.set(0, TILE_FOOT - 0.1);
    this.pop.pivot.set(0, TILE_FOOT);
    this.pop.position.set(0, TILE_FOOT);
    if (this.shadow) this.pop.addChild(this.shadow);
    this.bob.pivot.set(0, TILE_FOOT);
    this.bob.position.set(0, TILE_FOOT);
    this.bob.addChild(this.body);
    const cyc = b.type === 'barracks' ? 'o' : b.type === 'mine' ? 'p' : '';
    if (cyc) {
      const n = cyc === 'o' ? DOOR.frames : CART.frames;
      this.partTex = Array.from({ length: n }, (_, i) => tex(`${t.label}_${cyc}${i}`));
      if (this.partTex.every((d) => d !== Texture.EMPTY)) {
        // under the hit flash, which flashes the shut door: a ghost of it for a tenth of a second
        this.part = artSprite(this.partTex[0]!, TILE_FOOT);
        this.part.scale.set(k / PPU);
        this.part.visible = false;
        this.bob.addChild(this.part);
      }
    }
    this.bob.addChild(this.flash);
    this.pop.addChild(this.bob);
    if (LOOK_B) {
      const c = castSprite(t, TILE_FOOT);
      setCast(c, k / PPU, k / PPU);
      this.bob.addChildAt(c, 0);
    }
    const spot = PAY_SPOT[b.type];
    const at = badgeSpot(b.type);
    this.paySpot = spot ? { x: (spot.u - 0.5) * artW(t) * k, y: TILE_FOOT - (1 - spot.v) * artH(t) * k } : { x: at.x, y: at.y - 0.12 };
    if (b.type !== 'tower') this.pop.addChild(makeBadge(b));
    this.pop.addChild(this.dyn.g);
    this.root.addChild(this.pop, this.hp.g);
    // the meshes never destroy the geometry they share (Pixi leaves it to its owner)
    this.root.once('destroyed', () => this.flags?.geometry.destroy());
  }

  update(b: Building, f: Frame): void {
    const eng = f.eng;
    const born = (eng.tick - b.bornT + f.alpha) / TICK_RATE;
    const pop = Math.min(1, born * 4);
    // grows out of the ground: wider than tall at first, a little overshoot, then still
    const k0 = 0.6 + 0.4 * pop + (pop < 1 ? Math.sin(pop * Math.PI) * 0.15 : 0);
    this.pop.scale.set(pop < 1 ? k0 * 1.08 : 1, k0);
    showFlash(this.flash, hitFlash(eng.tick, b.hitT, f.alpha), 0.6);
    this.idle(b, f);
    // the moving parts: the badge's ring, the castle's coin timer, redrawn only when they move (a
    // Graphics rebuilt every frame was a geometry upload per building per frame)
    let ring = 0, color: string = COL.coin;
    switch (b.type) {
      case 'base':
        ring = b.timer / BUILD.base.incomeEvery!;
        break;
      case 'mine':
        ring = b.timer / BUILD.mine.incomeEvery!;
        break;
      case 'barracks': {
        // training; grey while the team is at the troop cap and the next troop waits
        const full = b.spawnT <= 0;
        const k = full ? 1 : 1 - b.spawnT / UNITS[b.unit as keyof typeof UNITS].spawn;
        // over the last breath the ring warms to the gold of the light gathering at the door
        // (birth.ts), so "nearly out" is said in the same colour in both places
        const near = full ? 0 : Math.max(0, 1 - b.spawnT / ticks(BIRTH.glow));
        const cold = full ? '#9ca3af' : RARITY_COLOR[b.rarity] ?? '#9aa5b1';
        ring = k;
        color = mix(cold, COL.coin, near);
        break;
      }
    }
    const step = Math.round(Math.max(0, Math.min(1, ring)) * RING_STEPS);
    if (step !== this.ring.step || color !== this.ring.color) {
      this.ring = { step, color };
      const p = this.dyn.p.clear();
      if (step > 0) badgeRing(p, b.type, step / RING_STEPS, color);
    }
    const k = b.hp / b.maxhp;
    const own = b.team === f.local;
    this.hpBar(b, k, own);
    this.smoke(f, k);
  }

  /** A hurt building smokes (bldSmoke.ts, D149): a puff now and then off the upper body of the
   *  picture, more often and darker as it burns low. It counts time, so a paused game (dt 0) adds
   *  none, and its rate follows the quality level's decoration, so the battery saver shows none. */
  private smoke(f: Frame, k: number): void {
    const lv = smokeLevel(k);
    const amb = fxAmbient();
    const dt = Math.min(f.dt, 0.1);
    if (!lv || amb <= 0) {
      this.smokeT = -1;
      return;
    }
    if (dt <= 0) return;
    // it starts part-way into a gap, not at a puff: the buildings one blow takes under half (a
    // siege volley, a splash) would otherwise all puff on the same frame, the lockstep the jittered
    // gap is there to break, and the first puff would land on the very frame of the hit
    if (this.smokeT < 0) this.smokeT = (0.25 + 0.75 * Math.random()) * smokeGap(lv);
    this.smokeT -= dt * amb;
    if (this.smokeT > 0) return;
    this.smokeT = smokeGap(lv);
    const [y0, y1] = SMOKE.fromY;
    const x = (Math.random() * 2 - 1) * SMOKE.spanX * this.wide;
    const y = TILE_FOOT - this.tall * (y0 + Math.random() * (y1 - y0));
    emitFx(lv === 2 ? 'bldSmokeHeavy' : 'bldSmoke', this.root.position.x + x, this.root.position.y + y);
  }

  /** The building's idle life (bldIdle.ts, D143): its flags, and the hop of a payout, a troop or
   *  a shot. All of it is read off the tick, alpha, Frame.time and the building's own timers, so a
   *  paused game holds it where it is. */
  private idle(b: Building, f: Frame): void {
    const eng = f.eng, at = (n: number) => (n + f.alpha) / TICK_RATE;
    this.flags?.set(f.time, this.phase, fxAmbient() > 0);
    let hop = 0;
    switch (b.type) {
      case 'base':
      case 'mine': {
        // A payout is the timer starting over, seen as it happens: not a timer standing at 0 (the
        // match's intro, where nothing counts yet), and not one found lower after the building was
        // off screen for a while. The hop then runs on the tick, so a pause holds it.
        if (eng.tick !== this.seenT) {
          if (b.timer < this.lastTimer && eng.tick - this.seenT <= 3 && b.timer < 3) {
            this.paidT = eng.tick - b.timer;
            emitFx('coinHop', this.root.position.x + this.paySpot.x, this.root.position.y + this.paySpot.y);
          }
          this.lastTimer = b.timer;
          this.seenT = eng.tick;
        }
        hop = payHop(b.type, at(eng.tick - this.paidT));
        if (b.type === 'mine') {
          const left = (BUILD.mine.incomeEvery! - b.timer - f.alpha) / TICK_RATE;
          this.showPart(cartTip(left, at(eng.tick - this.paidT)), CART.frames);
        }
        break;
      }
      case 'barracks': {
        if (!b.unit) break;
        const spawn = UNITS[b.unit as keyof typeof UNITS].spawn;
        // A troop due while the team is at its cap waits with spawnT at 0: the barracks stands up
        // out of its crouch from the tick that began (or is found standing, if that was off
        // screen), and pushes the troop out from wherever it stands when the troop does leave.
        if (eng.tick !== this.seenT) {
          if (b.spawnT <= 0) {
            if (this.fullT === NO_TICK) this.fullT = eng.tick - this.seenT <= 3 ? eng.tick : -1e9;
          } else if (this.fullT !== NO_TICK) {
            const waited = (eng.tick - (spawn - b.spawnT) - this.fullT) / TICK_RATE;
            this.pushFrom = heldCrouch(waited);
            this.doorFrom = doorHeld(waited);
            this.fullT = NO_TICK;
          }
          this.seenT = eng.tick;
        }
        if (b.spawnT <= 0) {
          hop = trainHop(0, null) * heldCrouch(at(eng.tick - this.fullT));
          this.showPart(doorHeld(at(eng.tick - this.fullT)), DOOR.frames);
        } else {
          const since = at(spawn - b.spawnT);
          if (since >= PUSH_S) this.pushFrom = this.doorFrom = 1;
          const left = (b.spawnT - f.alpha) / TICK_RATE, after = since < PUSH_S ? since : null;
          hop = trainHop(left, after, this.pushFrom);
          this.showPart(doorOpen(left, after, this.doorFrom), DOOR.frames);
        }
        break;
      }
      case 'tower': {
        const rate = BUILD.tower.rate!;
        if (b.cd > 0) hop = shotHop(at(rate - b.cd));
        break;
      }
    }
    this.bob.scale.set(1 - hop * 0.5, 1 + hop);
  }

  /** Show the moving part this far along: the nearest of its frames, or the picture's own. */
  private showPart(at: number, frames: number): void {
    const i = partFrame(at, frames);
    if (i === this.partAt) return;
    this.partAt = i;
    if (!this.part) return;
    this.part.visible = i > 0;
    if (i > 0) this.part.texture = this.partTex[i - 1]!;
  }

  private hpBar(b: Building, k: number, own: boolean): void {
    const hq = b.hp < b.maxhp ? Math.round(k * 1000) : -1;
    if (hq !== this.hpQ || own !== this.hpOwn) {
      this.hpQ = hq;
      this.hpOwn = own;
      const q = this.hp.p.clear();
      if (b.hp < b.maxhp) new Marks(q).hpBar(0, this.top - 0.1, b.type === 'base' ? 1.3 : 0.9, Math.max(0, k), own);
    }
  }
}
