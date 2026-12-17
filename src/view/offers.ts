// The local team's offers, stamped on their tiles: a flat white symbol with a thick dark rim per kind
// (a helmet for a barracks, a turret for a tower, a pickaxe for a mine, a question mark for a
// mystery) and the price under it. Only what stands is drawn in full colour (sprites.ts), so an offer never reads
// as a building (art/STYLE.md). A card the player just tapped turns edge-on (it flips) and fades;
// the building, or the mystery result, comes from the sim. A card that appears (the tiles around a
// flipped one open up) turns face-up from edge-on and drops into place. The symbol is a shared
// context per offer; the price is a picture number (digits.ts).

import { Container, Graphics } from 'pixi.js';
import { cardCost } from '../sim/economy';
import { OFFER_LIST } from '../sim/rules';
import { Marks } from './bodies';
import { CardCover } from './cardCover';
import { Num } from './digits';
import { inView, type Frame } from './frame';
import { emitFx } from './fx';
import { LOOK_B } from './lookB';
import { Pen } from './pen';
import { PriceSpots } from './priceSpots';
import { glyphCtx } from './stamp';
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
/** How an out-of-reach card on the player's OWN land steps back (ui-fix B, redone in D165). Around
 *  the own castle every open tile is an offer, and a ring of red prices the player cannot meet yet
 *  read as clutter, so such a card is drawn darker. It used to be drawn see-through (alpha 0.38),
 *  and a card over a soldier at 0.55: a flat cream stamp half-blended into a figure, or into the
 *  board, read as a ghost -- the stamp lost its rim and the soldier under it came out milky, so
 *  neither one read (D165). A card is solid now, always: it steps back by its COLOUR, a dusk-blue
 *  print of itself on the own ground and a dull red price, and where a figure stands on it the card
 *  goes under the figure (CardView.up) instead of turning see-through over it. A neutral tile's card
 *  keeps full colour: it is where the front is, and its price is still read while saving towards it.
 *  What can be bought is never dimmed: the bright one is what the player can act on (offers.test.ts). */
export const cardDim = (own: boolean, afford: boolean): boolean => own && !afford;
/** The dimmed card's symbol and coin (a tint over the cream face: the ink rim stays as dark as it was)
 *  and its price. */
export const DIM_TINT = 0x8ea3bf, DIM_PRICE = '#c46a5c';
/** Whether a card rides over the troops (CardView.tag) rather than under them (root), D165.
 *  - It rides over only while it can be paid, or while something tall stands on the tile below it
 *    (`below`): drawn under, that building would hide it for good (CardCover.below).
 *  - A figure standing on the card's own tile (`onTile`) always has it under: the figure is in
 *    front of it, and walks off within a second or two.
 *  - A figure on the tile just below (`over` without `onTile`) has it under too, but not where a
 *    building stands below: that figure is a soldier leaving its barracks or the guard by the
 *    castle, and under it the card went behind the building as well, as long as one stood there. */
export function cardUp(afford: boolean, below: boolean, onTile: boolean, over: boolean): boolean {
  if (!afford && !below) return false;
  if (onTile) return false;
  return below || !over;
}
/** Whether a card prints its whole price (D212). A price out of reach folds down to a small grey
 *  coin under the symbol: by mid-game thirty-odd red numbers stood over the board at once, most of
 *  them prices nobody could meet, and they were what made the board read as a spreadsheet. The
 *  number comes back the moment the gold reaches it, so what is bright on the board is what can be
 *  bought right now. A card mid-flip keeps the number it was bought with. This takes back D87's
 *  "a price you cannot meet is still a price you have to read": the dot still says there is a price
 *  there, and every price of a kind is the same (D81), so it is learnt from the ones in reach.
 *  Since D311 a price in reach prints only where priceSpots.ts lights it (`spot`: every card near
 *  the middle of the screen, and the nearest few of each kind beyond, D342) and folds to a GOLD coin
 *  elsewhere, and where a troop stands on the card: the coin still says it can be bought. */
export const priceFull = (afford: boolean, flipping: boolean, spot: boolean): boolean => flipping || (afford && spot);
/** The folded price's coin: smaller than the price's, centred under the symbol; grey out of reach,
 *  gold (its own colour) in reach (D311). Three quarters of the price's coin since D342: at 0.55 the
 *  gold one was a speck a player missed, and so read the card as having no price at all. */
export const DOT_K = 0.75, DOT_TINT = 0x9aa0a8;
/** A price the player can pay: the plain white sticker face. */
const PRICE_TINT = '#ffffff';

/** How a price is drawn, and where. The one invariant, held by offers.test.ts: what the player CAN
 *  buy is the bright one. Since D81 a price never changes, so there is no third colour for a cut
 *  one -- what a card costs is what it has always cost, and the only question the look answers is
 *  whether the player can meet it. Both prices are drawn at full strength on neutral ground, as the
 *  reference does it (D87); the one dimming is cardDim's, on the player's own land. */
export function priceLook(gold: number, cost: number): { tint: string; afford: boolean } {
  if (gold < cost) return { tint: POOR_TINT, afford: false };
  return { tint: PRICE_TINT, afford: true };
}

/** The coin's radius next to the price, as a multiple of the digits' own glyph height ph.
 *  Measured on the reference (D:/new/ref IMG_3700) against our k124 capture, in logical px: its
 *  coin is 9.3 x 11.0 with 60 px2 of gold beside a digit face 7.3 tall -- the coin is TALLER than
 *  the number it prices, 1.27 faces across. Ours was 4.5 x 4.5, 14 px2: 0.48 of that height and
 *  0.24 of that gold, and shorter than its own digits, so the price read as three numbers with a
 *  speck in front of them rather than as a cost (DECISIONS.md D125). It follows ph rather than
 *  sitting at a fixed scale, because ph is what the zoom moves. */
const COIN_K = 0.455;
/** The coin's place left of the price. */
const COIN_X = LOOK_B ? -0.3 : -0.24;

// The context is built at radius 1 and scaled DOWN, never up. Pixi tessellates a Graphics in its
// own local units, so a circle authored at radius 0.13 and then blown up 3.5x came out a visible
// polygon -- the coin's inner ring read as a diamond.
const coinCtx = () => Pen.shared('offer|coin', (p) => new Marks(p).coin(0, 0, 1));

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

interface CardView {
  root: Container;
  /** The layer over the troops (renderer.ts) a price row rides in while it can be paid: a soldier
   *  walking across a card hid what it cost just when the player was deciding. A price out of
   *  reach moves down into `root` instead and lets the troops cover it -- nobody is deciding about
   *  a card they cannot pay for, and in a melee four or five of them were being stamped in dark red
   *  across the soldiers, which is most of what made a fight read as noise.
   *
   *  What that traded away, and `CardCover.below` buys back: `root` is under the buildings as well as
   *  under the troops, and a building does not walk on. A castle on the tile one row down covers
   *  the whole price row of the card above it, for the entire match -- and the price a player
   *  cannot pay yet is exactly the one they are saving towards. So the row only drops when nothing
   *  stands below it. */
  tag: Container;
  glyph: Graphics;
  coin: Graphics;
  cost: Num;
  /** Whether the card (its symbol and price row) currently sits in `tag` (over the troops) rather
   *  than in `root`. A figure standing on the card, or just below it, always has it in `root`, under
   *  the figure: it is there in front of the card, and for the second it takes to walk past it
   *  covers the symbol, while the price row under its feet stays in sight (D165). */
  up: boolean;
  /** Whether the card is drawn dimmed (cardDim) as of its last frame; null before its first. */
  dim: boolean | null;
  /** Whether the price is printed whole (priceFull) as of its last frame; null before its first. */
  full: boolean | null;
  /** Whether the card could be paid for as of its last frame (the folded coin's colour). */
  afford: boolean | null;
  key: string;
  seen: number;
}

export class OfferLayer {
  /** Both layers are render groups of their own (D192): a card's symbol and price row move between
   *  them whenever a soldier walks onto or off it (CardView.up), and with the layers inside the
   *  world's group each move rebuilt the draw list of the whole board, some twice a second. */
  readonly root = new Container({ isRenderGroup: true, sortableChildren: true });
  /** The prices, drawn above the units. */
  readonly tags = new Container({ isRenderGroup: true });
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
  /** The tiles live units stand on, rebuilt each frame (CardCover.unitOver). */
  private occ = new Set<number>();
  /** Reads what stands round a card (CardCover), one for the layer, pointed at each frame. */
  private cover = new CardCover();
  /** Which cards in reach print their number this frame (D311). */
  private spots = new PriceSpots();

  reset(): void {
    this.lastFlip = null;
    this.flips.clear();
    this.flipLit.clear();
    this.faces.clear();
    this.reveals.clear();
    this.last = [];
    this.spots.lit.clear();
    for (const c of this.cards.values()) this.drop(c);
    this.cards.clear();
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam;
    const cover = this.cover.at(eng, cam);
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
    // indexed loops: every unit every frame (D200)
    const units = eng.units, guards = eng.guards;
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      if (u.alive && u.hp > 0) occ.add(u.tile);
    }
    // the castle guard walks the own land, where the cards are thickest
    for (let i = 0; i < guards.length; i++) {
      const g = guards[i];
      if (!g || g.dead) continue;
      const t = eng.tileAt(g.x, g.y);
      if (t) occ.add(t.i);
    }
    this.pickSpots(f, occ);
    const lit = this.spots.lit;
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
      // than as a greyed-out menu -- except on the own land, where it is printed darker (cardDim).
      const ph = Math.min(PRICE_MAX_H, Math.max(PRICE_H, PRICE_MIN_PX / zoom));
      const look = priceLook(Tm.gold, cost);
      // a card flipping away keeps the colour it was bought in: the purchase makes the tile the
      // player's own and takes the gold, and the card the player just tapped went dusk-blue mid-flip.
      // One not drawn before its flip (it came into view mid-flip) was one the player could pay for,
      // so it flips undimmed.
      const dim = ft !== undefined ? (c.dim ?? false) : cardDim(eng.tiles[i]!.owner === f.local, look.afford);
      const full = priceFull(look.afford, ft !== undefined, lit.has(i));
      // the folded price's digits are only hidden (alpha 0): nothing is redrawn while the gold
      // climbs towards it, and the number is set again the frame it can be paid
      if (full) c.cost.set(String(cost), { h: ph, tint: dim ? DIM_PRICE : look.tint, align: 'left', screen: zoom });
      if (LOOK_B) c.coin.scale.set(COIN_K * ph * (full ? 1 : DOT_K));
      // the card rides over the troops only while it can be paid (CardView.tag) -- unless something
      // stands on the tile below it, which would hide it for good instead of for the second a
      // soldier takes to walk past (CardCover.below). The symbol rides with its price: a price drawn
      // over a soldier whose own symbol was under him read as a number floating on his helmet.
      // Where a figure stands on it, it goes under the figure, solid (cardUp, D165).
      const up = cardUp(look.afford, cover.below(i), occ.has(i), cover.unitOver(occ, i));
      if (c.up !== up) {
        c.up = up;
        (up ? c.tag : c.root).addChild(c.glyph, c.coin, c.cost);
      }
      if (c.dim !== dim || c.full !== full || c.afford !== look.afford) {
        c.dim = dim;
        c.full = full;
        c.afford = look.afford;
        c.glyph.tint = dim ? DIM_TINT : 0xffffff;
        c.coin.tint = !full && !look.afford ? DOT_TINT : dim ? DIM_TINT : 0xffffff;
        c.cost.alpha = full ? 1 : 0;
        c.coin.x = full ? COIN_X : 0;
      }
      // the alpha is the flip's and the reveal's alone: a card at rest is never see-through
      c.root.alpha = alpha;
      c.tag.alpha = alpha;
    }
    this.cards.forEach((c, i, all) => {
      if (c.seen === n) return;
      this.drop(c);
      all.delete(i);
    });
  }

  /** Feeds the cards in reach on screen to `spots` and picks the ones that print their price: not
   *  one mid-flip (it prints anyway), not one still waiting to turn up, not one a troop stands on. */
  private pickSpots(f: Frame, occ: Set<number>): void {
    const eng = f.eng, cam = f.cam, spots = this.spots, gold = eng.team[f.local]!.gold, offers = eng.team[f.local]!.offers;
    // the camera's own centre; before it has one, the middle of what is in view
    const vis = f.vis, mid = cam.cam ?? { x: (vis.x0 + vis.x1) / 2, y: (vis.y0 + vis.y1) / 2 };
    spots.begin();
    for (let i = 0; i < offers.length; i++) {
      const oi = offers[i]!;
      if (oi < 0 || this.flips.has(i) || occ.has(i)) continue;
      const cost = cardCost(oi);
      if (gold < cost) continue;
      const v = cam.tv[i]!;
      if (!inView(f.vis, v.x, v.y) || (this.reveals.get(i) ?? 0) < 0) continue;
      const dx = v.x - mid.x, dy = (v.y - mid.y) / SQUASH;
      spots.offer(i, oi, dx * dx + dy * dy, eng.tiles[i]!.owner !== f.local);
    }
    spots.pick();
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
    cg.position.set(COIN_X, PRICE_Y);
    if (!LOOK_B) cg.scale.set(0.13);
    const cost = new Num();
    cost.position.set(LOOK_B ? -0.09 : -0.08, PRICE_Y);
    const tag = new Container();
    tag.addChild(glyph, cg, cost);
    this.root.addChild(root);
    this.tags.addChild(tag);
    c = { root, tag, glyph, coin: cg, cost, up: true, dim: null, full: null, afford: null, key: '', seen: 0 };
    this.cards.set(i, c);
    return c;
  }
}
