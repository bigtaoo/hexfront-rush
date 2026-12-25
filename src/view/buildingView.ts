// The buildings on the field and the ground they stand on: a building's picture, its pop-in, hit
// flash and badge (the disc at its foot that shows what it makes and how far along it is), plus
// the paved yard / low stone walls that mark out every tile with a building. Split out of
// sprites.ts, which draws everything else that stands on the field and keeps the y-sorting.
//
// The walls round the built tiles are wallLayer.ts. Only BuildingView leaves this file (with the
// badge's measures, which its tests check); the badge itself is private to it.

import { Container, Graphics, type Mesh, Sprite, Texture } from 'pixi.js';
import { TICK_RATE, ticks } from '../sim/fixed';
import { BUILD, UNITS } from '../sim/rules';
import type { Building } from '../sim/types';
import { BIRTH } from './birth';
import { CART, cartTip } from './bldCart';
import { DOOR, doorHeld, doorOpen, partFrame } from './bldDoor';
import { FlagPicture, flagsOf, heldCrouch, PAY_SPOT, payHop, PUSH_S, shotHop, trainHop } from './bldIdle';
import { SMOKE, smokeGap, smokeLevel } from './bldSmoke';
import { artH, artSprite, artW, atlas, PPU, setCast, TILE_FOOT } from './art';
import { Marks, shadowCtx } from './bodies';
import { hexNum, mixNum } from './color';
import type { Frame } from './frame';
import { emitFx, fxAmbient, FX_DT_MAX } from './fx';
import { FlashGate } from './flashGate';
import { showFlash } from './hitFlash';
import { type Live, liveGraphics, Pen } from './pen';
import { ShapePool } from './shapePool';
import { LOOK_B } from './lookB';
import { COL, RARITY_COLOR, SQUASH } from './viewConst';

/** A built mine's or barracks' badge: a dark disc at the building's foot showing what it makes (a
 *  coin, or the troop it trains) inside a ring that fills toward the next coin or troop. The badge
 *  and the full-colour picture are what tell a building from an offer's flat symbol (offers.ts). */
const BADGE_Y = LOOK_B ? 0.24 : 0.2;
export const BADGE_R = LOOK_B ? 0.2 : 0.27;
/** A barracks' troop on its badge is this many BADGE_R across its longer side: the whole figure,
 *  head to boots, just inside the disc. */
const BADGE_FIT = 1.8;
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
const badgeCtx = () => Pen.shared('badge', (p) => {
  p.circle(0, 0, BADGE_R + 0.06, 'rgba(24,18,12,0.88)');
  p.circle(0, 0, BADGE_R - 0.005, '#3a3f46');
});
const badgeCoinCtx = () => Pen.shared('badge|coin', (p) => new Marks(p).coin(0, 0, 0.17));
const portraitMaskCtx = () => Pen.shared('badge|mask', (p) => p.circle(0, 0, BADGE_R - 0.01, '#ffffff'));
/** A barracks' rarity as a count (D211): one small gem per tier above common, set on the bottom of
 *  its badge's rim in the tier's colour with a dark edge, so the tier reads by number and not by hue
 *  alone, at a glance from across the board. Drawn once per rarity and shared; no per-frame cost. */
export const GEM_D = 0.085, GEM_STEP = 0.8, GEM_R = BADGE_R + 0.05;
export const gemCount = (rarity: number): number => Math.max(0, Math.min(3, rarity | 0));
const gemsCtx = (rarity: number) =>
  Pen.shared(`badge|gems|${rarity}`, (p) => {
    const n = gemCount(rarity), color = RARITY_COLOR[rarity] ?? '#ffffff';
    for (let i = 0; i < n; i++) {
      // along the bottom of the rim, the middle gem straight under the portrait
      const a = Math.PI / 2 + (i - (n - 1) / 2) * GEM_STEP, x = Math.cos(a) * GEM_R, y = Math.sin(a) * GEM_R;
      p.poly([x, y - GEM_D * 1.2, x + GEM_D, y, x, y + GEM_D * 1.2, x - GEM_D, y], color, '#1a1410', 0.04);
    }
  });

function makeBadge(b: Building): Container {
  const c = new Container();
  const at = badgeSpot(b.type);
  c.position.set(at.x, at.y);
  c.addChild(new Graphics(badgeCtx()));
  if (b.type === 'barracks' && b.unit) {
    // the troop, fitted by its own opaque box and centred on it upright, cut round. Across, the
    // canvas middle is the troop's feet (D170), which is its body and not its weapon; the canvas
    // width is padding and the old fit to it drew a troop with a long weapon up to a fifth smaller.
    const t = atlas.unitTex(b.unit, b.team);
    const box = t.trim ?? { x: 0, y: 0, width: t.width, height: t.height };
    const sp = new Sprite({ texture: t, anchor: { x: 0.5, y: (box.y + box.height / 2) / Math.max(1, t.height) } });
    sp.scale.set((BADGE_R * BADGE_FIT) / Math.max(1, box.width, box.height));
    const mask = new Graphics(portraitMaskCtx());
    sp.mask = mask;
    c.addChild(mask, sp);
    if (gemCount(b.rarity) > 0) c.addChild(new Graphics(gemsCtx(b.rarity)));
  } else c.addChild(new Graphics(badgeCoinCtx()));
  return c;
}

/** Steps a badge ring fills in (under 1.5 px of arc each on a 3x phone): redrawn only on a new one. */
const RING_STEPS = 96;
/** The steps a building's hp bar is drawn in. */
const HP_STEPS = 200;
/** A white piece of the badge's ring, `len` RING_STEPS long from twelve o'clock, at the origin;
 *  drawn once per length and shared. */
const ringCtx = (len: number) =>
  Pen.shared(`ring|${len}`, (p) => p.arc(0, 0, BADGE_R + 0.025, -Math.PI / 2, -Math.PI / 2 + (len / RING_STEPS) * Math.PI * 2, '#ffffff', 0.055));
/** The longest power-of-two piece that fits in `step` steps: two of them, one from twelve
 *  o'clock and one turned to end at `step`, cover the ring filled to `step`. */
const ringPiece = (step: number) => 1 << Math.floor(Math.log2(step));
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
  /** Keeps the flash from strobing under steady fire (flashGate.ts). */
  private gate = new FlashGate();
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
  /** The ring round the badge, tinted (D189): two shared white pieces of the same power-of-two
   *  length overlapping, the second turned to end where the ring does. Each building drew its own
   *  arc again at every step, two or three rebuilt geometries a frame on a busy board; and a
   *  Graphics given another context makes Pixi rebuild the board's whole draw list, so the pieces
   *  are a pool's, which keeps a Graphics for each length and only turns and fades them.
   *  Not a render group (D193): one per building split the board's batches some thirty times a
   *  frame. And trimmed at each update, since it is ended only when the ring moves: the pieces of
   *  the lengths it has passed go (some eight band rebuilds a cycle) rather than stay faded and
   *  drawn, up to a dozen a building. */
  private ring = new ShapePool({ group: false, trimEvery: 1 });
  private dyn = this.ring.root;
  /** The ring as last shown: its RING_STEPS step and its tint. */
  private ringStep = -1;
  private ringTint = -1;
  private hp: Live = liveGraphics();
  /** The hp bar's last reading: hp quantised to 1/HP_STEPS, -1 while it is whole. */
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
    const t = atlas.buildingTex(b.type, b.team, b.rarity || 0);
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
      this.partTex = Array.from({ length: n }, (_, i) => atlas.tex(`${t.label}_${cyc}${i}`));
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
      const c = atlas.castSprite(t, TILE_FOOT);
      setCast(c, k / PPU, k / PPU);
      this.bob.addChildAt(c, 0);
    }
    const spot = PAY_SPOT[b.type];
    const at = badgeSpot(b.type);
    this.paySpot = spot ? { x: (spot.u - 0.5) * artW(t) * k, y: TILE_FOOT - (1 - spot.v) * artH(t) * k } : { x: at.x, y: at.y - 0.12 };
    if (b.type !== 'tower') this.pop.addChild(makeBadge(b));
    this.dyn.position.set(at.x, at.y);
    this.pop.addChild(this.dyn);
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
    showFlash(this.flash, this.gate.at(eng.tick, b.hitT, f.alpha), 0.6);
    this.idle(b, f);
    // the moving parts: the badge's ring, the castle's coin timer, redrawn only when they move (a
    // Graphics rebuilt every frame was a geometry upload per building per frame)
    let ring = 0, tint = hexNum(COL.coin);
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
        tint = near > 0 ? mixNum(cold, COL.coin, near) : hexNum(cold);
        break;
      }
      case 'tower': // it makes nothing: no ring
        break;
    }
    const step = Math.round(Math.max(0, Math.min(1, ring)) * RING_STEPS);
    if (step !== this.ringStep || tint !== this.ringTint) {
      this.ringStep = step;
      this.ringTint = tint;
      // an empty ring is its pieces faded out, not the ring hidden: hiding it and showing it again
      // at every spawn rebuilt the board's draw list twice a barracks cycle (D190)
      const ring = this.ring;
      ring.begin();
      if (step > 0) {
        const len = ringPiece(step), ctx = ringCtx(len);
        ring.take(ctx, 0, 0);
        ring.take(ctx, 0, 0, ((step - len) / RING_STEPS) * Math.PI * 2);
        this.dyn.tint = tint;
      }
      ring.end();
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
    const dt = Math.min(f.dt, FX_DT_MAX);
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
    // to 1/HP_STEPS: under a pixel of the widest bar at the closest zoom, and a bar under fire is
    // drawn again only when that much has gone, not at every hit (D189)
    // never 0 while it stands nor HP_STEPS once it is hit: rounded to either, a building on its
    // last few hp showed an empty bar and one just hit a full one (D190)
    const hq = b.hp < b.maxhp ? Math.min(HP_STEPS - 1, Math.max(1, Math.ceil(k * HP_STEPS))) : -1;
    if (hq !== this.hpQ || own !== this.hpOwn) {
      this.hpQ = hq;
      this.hpOwn = own;
      const q = this.hp.p.clear();
      if (b.hp < b.maxhp) new Marks(q).hpBar(0, this.top - 0.1, b.type === 'base' ? 1.3 : 0.9, Math.max(0, hq / HP_STEPS), own);
    }
  }
}
