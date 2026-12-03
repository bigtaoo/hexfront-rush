// The local team's offers, stamped on their tiles: a flat white symbol with a thick dark rim per kind
// (a helmet for a barracks, a turret for a tower, a pickaxe for a mine, a question mark for a
// mystery) and the price under it. Only what stands is drawn in full colour (sprites.ts), so an offer never reads
// as a building (art/STYLE.md). A card the player just tapped turns edge-on (it flips) and fades;
// the building, or the mystery result, comes from the sim. A card that appears (the tiles around a
// flipped one open up) turns face-up from edge-on and drops into place. The symbol is a shared
// context per offer; the price is a picture number (digits.ts).

import { Container, Graphics } from 'pixi.js';
import type { Engine } from '../sim/engine';
import { cardCost } from '../sim/economy';
import { OFFER_LIST } from '../sim/rules';
import { Marks } from './bodies';
import type { Camera } from './camera';
import { Num } from './digits';
import { inView, type Frame } from './frame';
import { emitFx } from './fx';
import { glide } from './hudFx';
import { LOOK_B } from './lookB';
import { sharedCtx, type Pen } from './pen';
import { SQUASH } from './viewConst';

/** How long a new card takes to turn face-up (s). */
const REVEAL = 0.35;
/** The cards a flip opens land one after another, out from the flipped tile: this much later per
 *  hex of distance (s), and only within FLIP_RIPPLE seconds of the flip. A wave out from where the
 *  player tapped says "this is what that did"; cards that pop up together say nothing. */
const RIPPLE = 0.07;
const FLIP_RIPPLE = 1.2;
/** The flip's turn: edge-on at this age (s), where the card claps over and throws its dust. */
const EDGE = 0.25;
/** The symbol's scale on its tile, and where its centre and the price row sit (view units).
 *
 *  MEASURED OFF THE REFERENCE, not chosen (D97). On its build plot (D:/new/ref, IMG_3660) a hex is
 *  180 px across and the cream symbol on an offer hex is 41 px wide: 0.23 of a hex width. Ours was
 *  0.30 wide and 0.45 TALL -- a third again as wide and nearly twice as tall -- and fourteen of
 *  them around a castle is what the player sees as a wall of stickers. The reference's own board
 *  carries the same number of offers and reads quietly because each one is a small mark on a tile
 *  that still shows as a tile. 0.82 puts our symbol at 0.235 of a hex. */
/** The two rows are places ON THE TILE, so they are foreshortened with the board (viewConst
 *  SQUASH) while the ink on them -- the symbol, the digits, the coin -- is not: a stamp lying on a
 *  cell 13% shorter has its rows 13% closer together and the same size lettering on them. */
const GLYPH_K = LOOK_B ? 0.82 : 1.3;
const GLYPH_Y = (LOOK_B ? -0.11 : -0.22) * SQUASH, PRICE_Y = (LOOK_B ? 0.26 : 0.46) * SQUASH;
/** The price's height (view units), a picture number (digits.ts). Also measured: the reference's
 *  price digits are 23-24 px tall on its 180 px hex, 0.131 of a hex width, where ours were 0.173.
 *  0.23 view units is 0.133 of a hex. */
const PRICE_H = LOOK_B ? 0.23 : 0.46;
/** The price is never drawn shorter than this on screen (px): at a phone's zoom PRICE_H alone came
 *  to about 9 px, too small to read at a glance. It grows only so far, or it would run into the
 *  symbol above it. 11, down from 13, for the same reason the heights came down: at the zoom a
 *  phone actually plays at, 13 was the floor that was binding and it drew the digits half again
 *  taller than the reference's. */
const PRICE_MIN_PX = 11, PRICE_MAX_H = PRICE_H * 1.45;
/** An offer the player cannot pay for: the price turns red, and that is the whole signal. The hue
 *  has been in and out three times. A dull clay (#b9a487) was unreadable (D70); a strong rust
 *  (#a81f12) was readable but shouted over a plaque (D83); a dark red cut into the plaque read
 *  well and said almost nothing (D84). The reference (D:/new/ref) settles it: no plaque at all, and
 *  an out-of-reach price is a plain bright red number with the same dark outline every other number
 *  has -- half the prices on its board are red and it reads fine, because the board under them is
 *  flat and nothing else on it is red. Nothing dims and nothing steps back: a price you cannot
 *  meet is still a price you have to read. See DECISIONS.md D87.
 */
const POOR_TINT = '#f2382a';
/** How strongly a card is drawn (its alpha), by where it lies and who stands on it (ui-fix B,
 *  partly reversing D87's "nothing fades"). Around the own castle every open tile is an offer, and a
 *  ring of red prices the player cannot meet yet read as clutter, so a card on the player's OWN land
 *  that is out of reach steps back to OWN_POOR_A. A neutral tile's card keeps full strength: it is
 *  where the front is, and its price is still read while saving towards it. A card over the troops
 *  (see CardView.tag) turns see-through while a soldier stands on or just below it, so the soldier
 *  shows through the stamp instead of being hidden by it. What can be bought is never faded by
 *  ownership: the bright one is what the player can act on (offers.test.ts). */
export const OWN_POOR_A = 0.38, UNDER_A = 0.55;
/** How fast a card's strength follows its wanted one (glide rate): a soldier stepping on and off
 *  must not make the stamp blink. */
const FADE_RATE = 10;
export function cardFade(own: boolean, afford: boolean, up: boolean, unitOver: boolean): number {
  let a = 1;
  if (own && !afford) a = OWN_POOR_A;
  if (up && unitOver) a = Math.min(a, UNDER_A);
  return a;
}
/** A price the player can pay: the plain white sticker face. */
const PRICE_TINT = '#ffffff';

/** How a price is drawn, and where. The one invariant, held by offers.test.ts: what the player CAN
 *  buy is the bright one. Since D81 a price never changes, so there is no third colour for a cut
 *  one -- what a card costs is what it has always cost, and the only question the look answers is
 *  whether the player can meet it. Both prices are drawn at full strength on neutral ground, as the
 *  reference does it (D87); the one dimming is cardFade's, on the player's own land. */
export function priceLook(gold: number, cost: number): { tint: string; afford: boolean } {
  if (gold < cost) return { tint: POOR_TINT, afford: false };
  return { tint: PRICE_TINT, afford: true };
}

/** The stamp's two colours: a light cream face and a dark brown ink rim. The glyph lies straight on
 *  the ground now, not on a plaque, so the rim carries it: dark enough to hold against any board. */
const FACE = LOOK_B ? '#f7ecd6' : '#fffaf0', INK = LOOK_B ? '#5a442e' : '#2b2118';
/** Ink rim width around a filled shape, and the extra width under a stroked one. */
const RIM = 0.07, RIM2 = 0.12;
/** The stamp's own hairline: at a phone's zoom RIM round every limb ate the cream (D124). */
const GLYPH_RIM = 0.05;

/** A stroked path with an ink rim: drawn twice, wide in ink, then narrower in cream. */
function inked(p: Pen, w: number, path: () => void): void {
  path();
  p.stroke(INK, w + RIM2, 'round');
  path();
  p.stroke(FACE, w, 'round');
}

function barracksGlyph(p: Pen, tier: number): void {
  // a HORNED helmet, and above all ONE SOLID CREAM MASS: in the reference the dark is a hairline
  // round the outside and two short lines inside it, never a frame round every limb. Our old mark
  // was a bare dome, 0.228 of a cell pitch across against the reference's 0.420, with a 2 px crest
  // post on top that at a phone's zoom could only read as height (DECISIONS.md D124).
  //
  // THE HORNS GO UP, NOT OUT (D134). The first cut of the mass hung them off the helmet's SIDES --
  // roots at x 0.185, tips at 0.385 and no higher than the dome's own crown -- so the widest, most
  // contrasted thing in the mark was a pair of wings and the dome was the gap between them: at the
  // 26 px the glyph is actually drawn at (GLYPH_K over a 38 px hex) it read as a bull's skull.
  // What makes a helmet a helmet is the DOME, so the dome is now the mark: it carries the full
  // half-width, its crown is the top of the shape, and the horns are two short tapering wedges
  // rooted on its shoulders that sweep out and up to tips level with the crown. The old pair was
  // 0.20 wide at the root and 0.31 long; these are 0.155 at the root and 0.24 long -- thicker in
  // proportion, so they survive the rim at 26 px, and short enough that the eye reads the dome first.
  p.g.beginPath();
  p.g.moveTo(-0.25, 0.155);
  p.g.lineTo(-0.245, -0.04);
  p.g.quadraticCurveTo(-0.345, -0.135, -0.42, -0.345);   // left horn, outer edge up to the tip
  p.g.quadraticCurveTo(-0.305, -0.305, -0.2, -0.195);    // and back down its inner edge to the dome
  p.g.quadraticCurveTo(-0.155, -0.335, 0, -0.335);       // the dome: wide, and the top of the mark
  p.g.quadraticCurveTo(0.155, -0.335, 0.2, -0.195);
  p.g.quadraticCurveTo(0.305, -0.305, 0.42, -0.345);
  p.g.quadraticCurveTo(0.345, -0.135, 0.245, -0.04);
  p.g.lineTo(0.25, 0.155);
  p.g.lineTo(0.115, 0.155);
  p.g.quadraticCurveTo(0.085, 0.025, 0, 0.04);           // the nasal, a shallow dip in the brow
  p.g.quadraticCurveTo(-0.085, 0.025, -0.115, 0.155);
  p.g.closePath();
  p.fill(FACE).stroke(INK, GLYPH_RIM);
  // the two short lines that carry a horn's root on past the outline, so it reads as attached
  p.g.beginPath();
  p.g.moveTo(-0.2, -0.195);
  p.g.quadraticCurveTo(-0.225, -0.115, -0.245, -0.04);
  p.g.moveTo(0.2, -0.195);
  p.g.quadraticCurveTo(0.225, -0.115, 0.245, -0.04);
  p.stroke(INK, GLYPH_RIM, 'round');
  // the price tier as pips: a dearer barracks card trains rarer troops more often
  for (let k = 0; k < tier; k++) p.circle((k - (tier - 1) / 2) * 0.18, 0.3, 0.05, FACE, INK, GLYPH_RIM);
}

function towerGlyph(p: Pen): void {
  p.poly([-0.24, 0.26, 0.24, 0.26, 0.18, -0.08, -0.18, -0.08], FACE, INK, RIM);
  p.poly([
    -0.34, -0.06, 0.34, -0.06, 0.34, -0.3, 0.2, -0.3, 0.2, -0.2, 0.07, -0.2, 0.07, -0.3,
    -0.07, -0.3, -0.07, -0.2, -0.2, -0.2, -0.2, -0.3, -0.34, -0.3,
  ], FACE, INK, RIM);
  p.rrect(-0.07, 0.08, 0.14, 0.18, 0.06, INK);
  p.rect(-0.03, 0.0, 0.06, 0.1, INK);
}

function mineGlyph(p: Pen): void {
  // a pickaxe, drawn as TWO SOLID MASSES and not as line art (D134). It used to be two stroked
  // paths of all but the same width -- a straight 0.11 handle under a curved 0.13 head -- and two
  // bars of one weight meeting at a corner is a hammer, not a pick: nothing in the mark said which
  // end was the iron. A pick's whole silhouette is the taper, so the head is now a crescent 0.16
  // thick at its middle and sharpening to blunt tips at both ends, and the haft a wedge hanging
  // straight down from under it. Every other glyph on the board is a filled shape with a hairline
  // round it (towerGlyph, barracksGlyph, and every mark in the reference); this one was the
  // exception and it was the one that would not read.
  p.g.beginPath();
  p.g.moveTo(-0.4, -0.1);
  p.g.quadraticCurveTo(-0.17, -0.37, 0, -0.37);
  p.g.quadraticCurveTo(0.17, -0.37, 0.4, -0.1);
  p.g.lineTo(0.35, -0.05);                               // a blunt tip: a point dies under the rim
  p.g.quadraticCurveTo(0.17, -0.205, 0.085, -0.21);
  p.g.lineTo(-0.085, -0.21);
  p.g.quadraticCurveTo(-0.17, -0.205, -0.35, -0.05);
  p.g.closePath();
  p.fill(FACE).stroke(INK, GLYPH_RIM);
  p.poly([-0.075, -0.235, 0.075, -0.235, 0.058, 0.3, -0.058, 0.3], FACE, INK, GLYPH_RIM);
  // the collar, where the iron is wedged onto the wood
  p.g.beginPath();
  p.g.moveTo(-0.072, -0.115);
  p.g.lineTo(0.072, -0.115);
  p.stroke(INK, GLYPH_RIM, 'round');
}

function mysteryGlyph(p: Pen): void {
  inked(p, 0.13, () => {
    p.g.beginPath();
    p.g.moveTo(-0.17, -0.16);
    p.g.arc(0, -0.16, 0.17, Math.PI, Math.PI * 2.45);
    p.g.lineTo(0.007, 0.09);
  });
  p.circle(0, 0.24, 0.07, FACE, INK, RIM);
}

/** A tile with a pennant on it: what the tug bar counts (hud.ts). The same cream stamp with the
 *  same hairline as the offers, so the HUD's marks and the board's read as one set. */
function tileGlyph(p: Pen): void {
  p.poly([-0.36, 0.08, 0, -0.1, 0.36, 0.08, 0.36, 0.2, 0, 0.38, -0.36, 0.2], FACE, INK, GLYPH_RIM);
  p.poly([-0.36, 0.08, 0, 0.26, 0.36, 0.08], null, INK, GLYPH_RIM);
  p.rect(-0.05, -0.42, 0.07, 0.6, FACE, INK, GLYPH_RIM);
  p.poly([0.02, -0.42, 0.34, -0.3, 0.02, -0.17], FACE, INK, GLYPH_RIM);
}

function glyphCtx(key: string) {
  return sharedCtx(`glyph|${key}`, (p) => {
    switch (key) {
      case 'mine':
        return mineGlyph(p);
      case 'tower':
        return towerGlyph(p);
      case 'myst':
        return mysteryGlyph(p);
      case 'helm':
        return barracksGlyph(p, 0);
      case 'tile':
        return tileGlyph(p);
      default:
        return barracksGlyph(p, Number(key.slice(3)) || 1);
    }
  });
}

/** The HUD's small marks, in the offers' own stamp (about 0.85 across at scale 1): a helmet for an
 *  army, a pick, a tower, a tile with a pennant for land held. */
export type HudGlyph = 'helm' | 'mine' | 'tower' | 'tile';
export const hudGlyph = (key: HudGlyph) => glyphCtx(key);

/** The coin's radius next to the price, as a multiple of the digits' own glyph height ph.
 *  Measured on the reference (D:/new/ref IMG_3700) against our k124 capture, in logical px: its
 *  coin is 9.3 x 11.0 with 60 px2 of gold beside a digit face 7.3 tall -- the coin is TALLER than
 *  the number it prices, 1.27 faces across. Ours was 4.5 x 4.5, 14 px2: 0.48 of that height and
 *  0.24 of that gold, and shorter than its own digits, so the price read as three numbers with a
 *  speck in front of them rather than as a cost (DECISIONS.md D125). It follows ph rather than
 *  sitting at a fixed scale, because ph is what the zoom moves. */
const COIN_K = 0.455;

// The context is built at radius 1 and scaled DOWN, never up. Pixi tessellates a Graphics in its
// own local units, so a circle authored at radius 0.13 and then blown up 3.5x came out a visible
// polygon -- the coin's inner ring read as a diamond.
const coinCtx = () => sharedCtx('offer|coin', (p) => new Marks(p).coin(0, 0, 1));

/** lookB: the card is a flat stamp on the ground -- a cream glyph with a dark rim, a small coin and
 *  the price -- and nothing else. It used to be a carved wooden plaque: a body, a drop shadow, a
 *  lit lip and a gold rim when you could afford it, thirty of them at once around a castle. The
 *  reference (D:/new/ref) draws exactly the same information with no card under it at all, and its
 *  board is the quieter one for it: a plaque is a second object competing with the building it is
 *  offering you. What marks an offer you can pay for is now the one thing it needs to be, the
 *  colour of the number. See DECISIONS.md D87. */
/** The card's geometry as the rest of the view needs it: how far below its own tile centre the
 *  stamp reaches, and the two rows on its face. buildingView.ts sizes the buildings against these
 *  so a wall never grows into the card on the tile one row up. */
// the coin is the lowest thing on the card now, not the bottom of the digits (COIN_K)
const PRICE_DROP = Math.max(PRICE_H / 2, COIN_K * PRICE_MAX_H);
export const CARD_BOX = { bottom: PRICE_Y + PRICE_DROP, glyphY: GLYPH_Y, priceY: PRICE_Y } as const;

/** Whether a live soldier stands on tile i or on a tile drawn just below it, whose figure reaches
 *  up over i's stamp. `occ` holds the tiles live units stand on this frame. */
export function unitOver(eng: Engine, cam: Camera, occ: ReadonlySet<number>, i: number): boolean {
  if (occ.has(i)) return true;
  const y = cam.tv[i]!.y;
  for (const j of eng.tiles[i]!.nb) if (cam.tv[j]!.y > y && occ.has(j)) return true;
  return false;
}

/** Whether something that stands tall sits on a tile BELOW this one, where it would cover the price
 *  row. Only the two neighbours one row down can reach it: a left or right neighbour's centre is
 *  1.73 away and no building is drawn wider than 1.73 minus the lane between two of them
 *  (buildingView.ts), so its silhouette never arrives at the digits in the middle of this tile.
 *
 *  This is read off `cam.tv`, the drawn board, not off the tile's own row: the red player's view is
 *  a coordinate remap of the same map (camera.ts), so "below" means below on screen for both. */
export function coveredBelow(eng: Engine, cam: Camera, i: number): boolean {
  const y = cam.tv[i]!.y;
  for (const j of eng.tiles[i]!.nb) {
    if (cam.tv[j]!.y <= y) continue;
    const n = eng.tiles[j]!;
    if (n.bld || n.obst) return true;
  }
  return false;
}

interface CardView {
  root: Container;
  /** The layer over the troops (renderer.ts) a price row rides in while it can be paid: a soldier
   *  walking across a card hid what it cost just when the player was deciding. A price out of
   *  reach moves down into `root` instead and lets the troops cover it -- nobody is deciding about
   *  a card they cannot pay for, and in a melee four or five of them were being stamped in dark red
   *  across the soldiers, which is most of what made a fight read as noise.
   *
   *  What that traded away, and `coveredBelow` buys back: `root` is under the buildings as well as
   *  under the troops, and a building does not walk on. A castle on the tile one row down covers
   *  the whole price row of the card above it, for the entire match -- and the price a player
   *  cannot pay yet is exactly the one they are saving towards. So the row only drops when nothing
   *  stands below it. */
  tag: Container;
  glyph: Graphics;
  coin: Graphics;
  cost: Num;
  /** Whether the card (its symbol and price row) currently sits in `tag` (over the troops) rather
   *  than in `root`. */
  up: boolean;
  /** The card's strength as drawn (cardFade), gliding to the wanted one; -1 before its first frame. */
  fade: number;
  key: string;
  seen: number;
}

export class OfferLayer {
  readonly root = new Container({ sortableChildren: true });
  /** The prices, drawn above the units. */
  readonly tags = new Container();
  /** tile -> seconds since the local player flipped that card */
  readonly flips = new Map<number, number>();
  /** flips whose opening light has played (a paused game keeps a new flip at t = 0 for many frames) */
  private flipLit = new Set<number>();
  /** tile -> the face of a card being flipped, so a spent card (a mystery) finishes its flip */
  private faces = new Map<number, number>();
  /** tile -> seconds since its card appeared (whether on screen or not) */
  private reveals = new Map<number, number>();
  /** each tile's offer last frame, to see cards appear */
  private last: number[] = [];
  private cards = new Map<number, CardView>();
  private frame = 0;
  /** The local player's last flip, the centre of the ripple its new cards land in. */
  private lastFlip: { x: number; y: number; t: number } | null = null;
  private clock = 0;
  /** The tiles live units stand on, rebuilt each frame (unitOver). */
  private occ = new Set<number>();

  reset(): void {
    this.lastFlip = null;
    this.flips.clear();
    this.flipLit.clear();
    this.faces.clear();
    this.reveals.clear();
    this.last = [];
    for (const c of this.cards.values()) this.drop(c);
    this.cards.clear();
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam;
    const Tm = eng.team[f.local]!;
    this.clock += f.dt;
    for (const [ti, t] of this.flips) {
      const nt = t + f.dt;
      // The same light and the same dust for every card, whatever is under it: what it was is
      // only played once the sim says (renderer.onEvent), never guessed here (hidden cards rule).
      const v = cam.tv[ti];
      if (v && !this.flipLit.has(ti)) {
        this.flipLit.add(ti);
        emitFx('flipStart', v.x, v.y);
        this.lastFlip = { x: v.x, y: v.y, t: this.clock };
      }
      if (v && t < EDGE && nt >= EDGE) emitFx('flipEdge', v.x, v.y);
      if (nt > 0.7 || eng.tiles[ti]!.bld) {
        this.flips.delete(ti);
        this.flipLit.delete(ti);
        this.faces.delete(ti);
      } else this.flips.set(ti, nt);
    }
    for (const [ti, t] of this.reveals) {
      const nt = t + f.dt;
      if (nt >= REVEAL) {
        this.reveals.delete(ti);
        const v = cam.tv[ti];
        if (v && inView(f.vis, v.x, v.y)) emitFx('revealLand', v.x, v.y);
      } else this.reveals.set(ti, nt);
    }
    const last = this.last;
    const n = ++this.frame;
    const zoom = cam.scale;
    const occ = this.occ;
    occ.clear();
    for (const u of eng.units) if (u.alive && u.hp > 0) occ.add(u.tile);
    for (let i = 0; i < Tm.offers.length; i++) {
      let oi = Tm.offers[i]!;
      const was = last[i] ?? -1;
      last[i] = oi;
      if (oi >= 0 && was < 0) {
        // a negative start waits its turn in the ripple
        const lf = this.lastFlip, v = cam.tv[i];
        let wait = 0;
        if (lf && v && this.clock - lf.t < FLIP_RIPPLE) wait = Math.min(0.5, (Math.hypot(v.x - lf.x, (v.y - lf.y) / SQUASH) / Math.sqrt(3)) * RIPPLE);
        this.reveals.set(i, -wait);
      }
      if (this.flips.has(i)) {
        if (oi >= 0 && !this.faces.has(i)) this.faces.set(i, oi);
        else if (oi < 0) oi = this.faces.get(i) ?? -1;
      }
      if (oi < 0) continue;
      const v = cam.tv[i]!;
      if (!inView(f.vis, v.x, v.y)) continue;
      const off = OFFER_LIST[oi]!;
      const cost = cardCost(oi);
      const c = this.card(i);
      c.seen = n;
      const ft = this.flips.get(i);
      let sx = 1, lift = 0, alpha = 1;
      const rt = this.reveals.get(i);
      if (ft !== undefined) {
        sx = Math.max(0.04, Math.abs(Math.cos((Math.min(1, ft / 0.25) * Math.PI) / 2)));
        lift = Math.min(1, ft / 0.12) * 0.18;
        alpha = ft > 0.25 ? Math.max(0.25, 1 - (ft - 0.25) * 3) : 1;
      } else if (rt !== undefined && rt < 0) {
        sx = 0.04;
        alpha = 0;
      } else if (rt !== undefined) {
        const k = rt / REVEAL;
        sx = Math.max(0.04, Math.sin((k * Math.PI) / 2));
        lift = (1 - k) * 0.3;
        alpha = Math.min(1, 0.3 + k);
      }
      c.root.position.set(v.x, v.y - lift);
      c.root.zIndex = v.y;
      c.root.scale.set(sx, 1);
      c.tag.position.copyFrom(c.root.position);
      c.tag.scale.set(sx, 1);
      if (c.key !== off.key) {
        c.key = off.key;
        c.glyph.context = glyphCtx(off.key);
      }
      // what the player cannot pay for keeps its symbol at full strength and turns its price red
      // (priceLook), so a board nothing on it can be bought from still reads as a board rather
      // than as a greyed-out menu.
      const ph = Math.min(PRICE_MAX_H, Math.max(PRICE_H, PRICE_MIN_PX / zoom));
      const look = priceLook(Tm.gold, cost);
      c.cost.set(String(cost), { h: ph, tint: look.tint, align: 'left', screen: zoom });
      if (LOOK_B) c.coin.scale.set(COIN_K * ph);
      // the card rides over the troops only while it can be paid (CardView.tag) -- unless something
      // stands on the tile below it, which would hide it for good instead of for the second a
      // soldier takes to walk past (coveredBelow). The symbol rides with its price: a price drawn
      // over a soldier whose own symbol was under him read as a number floating on his helmet.
      const up = look.afford || coveredBelow(eng, cam, i);
      if (c.up !== up) {
        c.up = up;
        (up ? c.tag : c.root).addChild(c.glyph, c.coin, c.cost);
      }
      const own = eng.tiles[i]!.owner === f.local;
      const want = cardFade(own, look.afford, up, up && unitOver(eng, cam, occ, i));
      c.fade = c.fade < 0 ? want : glide(c.fade, want, f.dt, FADE_RATE);
      c.root.alpha = alpha * c.fade;
      c.tag.alpha = alpha * c.fade;
    }
    for (const [i, c] of this.cards) {
      if (c.seen === n) continue;
      this.drop(c);
      this.cards.delete(i);
    }
  }

  private drop(c: CardView): void {
    c.root.destroy({ children: true });
    c.tag.destroy({ children: true });
  }

  private card(i: number): CardView {
    let c = this.cards.get(i);
    if (c) return c;
    const root = new Container();
    const glyph = new Graphics();
    glyph.position.set(0, GLYPH_Y);
    glyph.scale.set(GLYPH_K);
    const cg = new Graphics(coinCtx());
    cg.position.set(LOOK_B ? -0.3 : -0.24, PRICE_Y);
    if (!LOOK_B) cg.scale.set(0.13);
    const cost = new Num();
    cost.position.set(LOOK_B ? -0.09 : -0.08, PRICE_Y);
    const tag = new Container();
    tag.addChild(glyph, cg, cost);
    this.root.addChild(root);
    this.tags.addChild(tag);
    c = { root, tag, glyph, coin: cg, cost, up: true, fade: -1, key: '', seen: 0 };
    this.cards.set(i, c);
    return c;
  }
}
