// How the ground looks: every tile's colours and the shared drawing context each look gets, the
// team colours a territory and its front line wear, and the ground's patches. Split out of
// ground.ts, which keeps the Graphics, the borders and the guard leashes and only asks this file
// what each tile looks like (GroundLook.ctxOf).
//
// The colours are the view's own (art/STYLE.md: muted, warm, no pure primaries); the sim's theme
// only says which theme it is. The colour arithmetic itself is color.ts.

import type { Engine } from '../sim/engine';
import { hexDist } from '../sim/hex';
import { baseTile, type ThemeKey, type Tile } from '../sim/map';
import { TEAM_BLUE, TEAM_RED, TEAMS } from '../sim/rules';
import { mix, sat, val, vAdd, vSat, vUp } from './color';
import { hexPts, Pen } from './pen';
import { LOOK_B } from './lookB';
import { groundSkin } from './arenaGround';
import { SKINS, type MapSkin } from './skins';

/** Hexes from a castle: the home country, then the open field; past that is the contested middle. */
const HOME_BAND = 4, FIELD_BAND = 8;

/** The backdrop around the map, for the renderer's clear colour. */
export const groundBg = (theme: ThemeKey, seed: number): string => groundSkin(theme, seed).bg;

/** A team's ground, and the line along its front. BOTH ARE DERIVED FROM THE GROUND THEY SIT ON,
 *  and that is the one thing a hand-written pair of colours cannot do. The reference (D:/new/ref)
 *  was read again, this time on all 122 frames instead of the one sand board, and its territories
 *  turn out to be a single rule applied to whatever the ground happens to be: the bare tile mixed
 *  about 55% toward that team's own front-line colour. Four measurements, two grounds, one mix:
 *
 *    sand   #daa75c -> red #ee6745, blue #7e9fb6
 *    forest #357167 -> red #a4544f, blue #338cbf
 *
 *  and `mix(ground, '#ff3333', 0.55)` / `mix(ground, '#3399ff', 0.55)` lands within a few units of
 *  each of those four. It also reproduces the pair this replaces, which was measured off the sand
 *  board and is therefore right there and nowhere else: on a dark board a fixed #7897ad is *paler*
 *  than the ground, and a player's own country stops reading as blue and reads as fog.
 *
 *  What looked like a deliberate inequality -- the enemy's land loud and lighter than the ground,
 *  your own calm and darker -- is this rule plus hue arithmetic, not an authored asymmetry. Both
 *  line colours are value 1.0; mixing one into warm sand raises its value (0.855 -> 0.93) and the
 *  other lowers it (-> 0.71), because sand has little blue in it to begin with. The effect is real
 *  and worth keeping, which is why it is still described here -- but it comes out of the mix for
 *  free on every skin, instead of holding only on the one the numbers were taken from.
 *
 *  The line is the loudest mark anywhere in the game and the only near-pure colour in it: #3399ff
 *  and #ff3333, sitting on the edge itself (LINE_IN), not tucked inside the tile. A dark border is
 *  a seam between two fills; a bright one is a front.
 *
 *  The hex grid does NOT stop at the border: the first cut of this dropped it inside a territory
 *  and the owned land read as one shapeless blob you could not count tiles in. `grid` is 6% down in
 *  value from the field it edges -- quieter than the line on open ground, loud enough to see a cell.
 *
 *  THERE IS NO STAMP ON A TERRITORY TILE ANY MORE. There used to be one -- a lozenge struck on
 *  every owned hex, the field pulled a third further toward the line colour and a fifth down in
 *  value -- put there so a wash over twenty hexes would read as twenty tiles you can count instead
 *  of as one shape. The reference does the same job with the grid line and nothing else: zoom its
 *  own territory (IMG_3717, the offer cluster at 1.6x) and the blue hexes are a flat #348cbf with
 *  one line between them at #2e82b7, 0.031 of value down, and not a mark inside any of them. Our
 *  grid already runs inside a territory for exactly that reason (below), so the lozenge was the
 *  same statement a second time, on up to a hundred and ten hexes at once -- and it is the kind of
 *  repeated small mark that the board was called cluttered for.
 *  See DECISIONS.md D85, D86, D87, D88, D91, D94. */
export const TEAM_LINE: Record<number, string> = LOOK_B
  ? { [TEAM_BLUE]: '#3399ff', [TEAM_RED]: '#ff3333' }
  : { [TEAM_BLUE]: '#2c55a0', [TEAM_RED]: '#b13a2a' };

/** How far a team's ground is pulled toward its own line colour: the reference's own 0.55. The
 *  legacy look (?looka) keeps its softer wash. */
const TERRITORY_MIX = LOOK_B ? 0.55 : 0.4;
/** A territory's tile is no longer that colour end to end (D213): two minutes in, half the board
 *  was flat red or blue and nobody could say whether it was grass, sand or snow any more. The
 *  tile keeps its own ground -- its zone, its patch -- pulled only this far toward the line, and
 *  the full team colour (teamLook) goes round its edge as a band EDGE_W deep, inside the grid line.
 *  Ownership still reads at a glance as a honeycomb of the team's colour; the ground reads through
 *  the middle of every cell. */
export const FILL_MIX = LOOK_B ? 0.12 : 0.1;
export const EDGE_W = 0.14;

export interface TeamLook {
  top: readonly [string, string];
  grid: string;
  line: string;
}
const teamLooks = new Map<string, TeamLook>();

/** A team's look on one skin's ground. Cached: a board has two of these, and a tile that changes
 *  hands asks for one every time. The field is mixed off the skin's *open field* zone, not the
 *  tile's own zone, so a territory's edge band is one colour from end to end. Since D213 `top` is
 *  that band's colour and no longer the whole tile's (FILL_MIX). */
export function teamLook(sk: MapSkin, team: number): TeamLook {
  const key = `${sk.key}|${team}`;
  const had = teamLooks.get(key);
  if (had) return had;
  const line = TEAM_LINE[team]!;
  const top = [mix(sk.top[1][0], line, TERRITORY_MIX), mix(sk.top[1][1], line, TERRITORY_MIX)] as const;
  const look: TeamLook = {
    top,
    grid: vUp(top[0], 0.94),
    line,
  };
  teamLooks.set(key, look);
  return look;
}

/** How thick a tile is: what shows below it along the map's rim (view units). Only the rim shows
 *  it now -- the tiles meet edge to edge, so a lower row's top covers the side of the row above. */
const SIDE_H = LOOK_B ? 0.26 : 0.16;
/** The tiles tile exactly: no gap, no carved block, one continuous plane. A board of separate
 *  blocks -- each with a lit bevel, a shaded groove and wood grain under its paint -- is sixty
 *  drawn lines and a texture on every hex on screen. The reference board (D:/new/ref) is a flat
 *  plane with a hairline grid, and reads quiet at far *higher* chroma for it: it is the texture and
 *  the value noise that tire the eye, not the colour. See DECISIONS.md D87. */
const TILE_R = LOOK_B ? 1.0 : 1.01;

/** One tile: a flat fill plus a line of its own colour a shade darker around it, so the board reads
 *  as a honeycomb of cells and not as a painted field. Two neighbours stroke their shared edge in
 *  the same place, so the grid stays one line wide.
 *
 *  GRID_W IS MEASURED, AND IT IS A HAIRLINE. Counted properly this time: every column of two of the
 *  reference's forest boards (D:/new/ref IMG_3717 rows 1700-2300, IMG_3707 rows 1500-2200) is walked
 *  and every dark run that closes a prop-free 136 px cell is measured -- 292 and 229 cells, and both
 *  frames put the line at a MEDIAN OF 5 PIXELS, 0.122 of value under the interior it edges. Its
 *  board is squashed to 0.87, so 5 px across a horizontal edge is 5.75 px of real depth against a
 *  hex radius of 90.5: 0.064 of a radius, which on ours (radius 65.4 device px at a phone's zoom) is
 *  4.2 px. This number went to 0.11 once, off a single scan that read "11 px of line" -- that scan
 *  crossed a corner where three hexes meet and their strokes join, which is the widest the line ever
 *  is and not the line. One scan is not a measurement; 521 cells are.
 *
 *  So the honeycomb is a hairline a tenth down, and what closes a cell is the lit rim below as much
 *  as the line. The first cut drew it at 0.03 and 5% down -- a quarter of the ink, and at a phone's
 *  zoom the honeycomb simply was not there; the second went to 14% down off a shadowed patch of the
 *  reference's sand, which inked an outline on every hex. See DECISIONS.md D88, D89, D110. */
const GRID_W = LOOK_B ? 0.064 : 0.035;

/** The lit lip along a tile's two LOWER edges, and THE ONLY SHADING A TILE HAS. Measured three
 *  times now, and this is the first reading taken off enough of the reference to trust.
 *
 *  HOW IT WAS MEASURED THIS TIME. One scan down one column is worth nothing: D92 found a vertical
 *  gradient that is not there, D94 read +0.027 off two columns, and the third read +0.010 off a
 *  column of ours crossing the guard leash's dashed ring -- 0.13 of white, a +0.07 band across the
 *  scan, taken for the lip. So: in the reference's open forest field (D:/new/ref IMG_3717, rows
 *  1700-2300) every column is walked, its dark grid runs found, and every pair of runs 132-140 px
 *  apart with no prop between them is resampled to 69 samples and folded -- 148 cells, median, each
 *  normalised by its own interior so the patches below cannot tilt the result.
 *
 *  WHAT 148 CELLS SAY. The interior is FLAT to within 0.002 for the first 0.78 of the cell -- no
 *  gradient, and no lift at all on the upper edges, which is why the ring this used to stroke around
 *  the whole hex at +0.012 is gone. Then a RAMP over the last 0.23: +0.006, +0.012, +0.018, +0.024,
 *  peaking at +0.025 four px before the line and easing back to +0.017 at it. So the lift is +0.025
 *  of value, absolute (the grid line's own step, skins.ts), directional -- a lit bottom rim is a
 *  thickness where a ring is an outline -- and a RAMP, not a step.
 *  A step is what one band draws, and at this depth the eye reads a single band as a drawn plate.
 *  Hence RIM_N: four bands, each one deeper and a quarter dimmer, which is 0.42 of a radius of ramp
 *  (the measured 0.23 of a cell's height, turned back into a depth perpendicular to a 30-degree
 *  edge) for four polygon fills in a context that is cached per colour.
 *
 *  D87 was right to delete the bevel it found -- a hard lit edge on three sides, a shaded groove on
 *  the other three, wood grain and two dome highlights -- and wrong to leave nothing in its place.
 *  This is a tenth of that ink: one colour, no texture, no second hue. DECISIONS.md D87, D89, D94,
 *  D110. */
const RIM_W = 0.42, RIM_D = 0.025, RIM_N = 4;

/** The ground's patches, and the one thing a flat fill cannot fake.
 *
 *  MEASURED, not chosen (D98). Scanning the reference's open forest field (D:/new/ref, IMG_3717)
 *  along four horizontal lines and reading the plateaus between its grid lines, its bare tiles sit
 *  at four levels -- 0.441, 0.456, 0.487, 0.505 of value -- in RUNS OF THREE TO FIVE TILES: y=2030
 *  reads 488 488 488 488, then 454 454 454, then 441 441 441. Ours had a per-tile checker whose two
 *  shades are one 255th of value apart (skins.ts, which is no checker at all) over a smooth
 *  three-band zone gradient, so twenty tiles at a stretch came out one flat colour -- which is the
 *  whole of "our tiles look like pure colour painted on".
 *
 *  So seeded spots are scattered over the board and every tile takes its nearest spot's level as an
 *  absolute step of value -- a Voronoi, not a block grid, because the reference's patches have
 *  ragged hex outlines where a block grid draws rectangles.
 *
 *  AND THE STEP IS HALF WHAT IT WAS, over patches two-thirds the size (D134). Fifteen spots over
 *  325 tiles is twenty-odd tiles a patch and the extremes were 0.048 of value apart, so a top patch
 *  meeting a bottom one drew one straight boundary twenty tiles long with a 5% step across it: in
 *  the open field beside the home castle that reads as a seam, and it is the one thing on the board
 *  a player asked about. The reference's own runs are three to five tiles, so the spots go to 24
 *  and the span to 0.026, inside the 0.015-to-0.031 its adjacent tiers sit at. More edges at half
 *  the step is texture; fewer at twice the step is a join.
 *
 *  AND THEY ARE CENTRED ON THE SKIN, NOT STACKED ON IT (D115). This note held for ten versions that
 *  the skins' green was the reference's FLOOR, so the steps only went up. Read by the MODAL colour
 *  of each bare cell at FULL resolution (a resize blends the extremes in, which is how the old
 *  reading went wrong), the reference's forest is two populations, 0.486 (#347c72) and 0.443
 *  (#357167), over a dark tier at 0.396 and 0.322: 0.441 is its MIDDLE, and skins.ts's zones --
 *  0.478, 0.439, 0.396 -- sit on those tiers already. A ramp that only went up lifted the board
 *  0.022 clear of its own skin. So the three keep their measured shape, shifted down by their own
 *  mean: the skin is their CENTRE.
 *
 *  And the levels are dealt out k % 3, not rolled: rolling them put eleven of the then sixteen
 *  spots on the brightest level on seed 2 -- 237 of 325 tiles, which is not patchiness but the
 *  whole board lifted, with a few dark corners. Dealing holds the mean at zero while the spots'
 *  positions, which are rolled, still make every board different.
 *
 *  Territory tiles keep their patch too since D213 (FILL_MIX). */
export const PATCH_N = 24, PATCH_D = [-0.012, -0.002, 0.014] as const;

/** Which patch each tile fell in: nearest of PATCH_N spots scattered over the board from the map
 *  seed, so both clients of one match lay the same patches (nothing here is networked). */
export function groundPatches(tiles: readonly Tile[], seed: number): Int8Array<ArrayBuffer> {
  const out = new Int8Array(tiles.length);
  // murmur3's finalizer, not one multiply: one multiply left the top bits unmixed and on seed 2
  // all sixteen spots drew a level from the outer thirds, so the board came out with two levels
  // and not three (163 tiles / 0 / 162).
  const rnd = (n: number) => {
    let h = seed ^ Math.imul(n, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
  };
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const spots = Array.from({ length: PATCH_N }, (_, k) => ({
    x: x0 + rnd(k * 3 + 1) * (x1 - x0),
    y: y0 + rnd(k * 3 + 2) * (y1 - y0),
    lv: k % PATCH_D.length,
  }));
  for (const t of tiles) {
    let lv = 1, best = Infinity;
    for (const s of spots) {
      const d = (t.x - s.x) ** 2 + (t.y - s.y) ** 2;
      if (d < best) {
        best = d;
        lv = s.lv;
      }
    }
    out[t.i] = lv;
  }
  return out;
}

/** What a skin's grid line says, read off the one zone it was written against. A skin writes the
 *  line as a COLOUR beside its home zone's top (skins.ts), and a colour beside one zone is two
 *  numbers about every zone: how far under its tile the line sits, and how much more saturated it
 *  is than the ground it cuts. Both are re-applied per tile in ctxOf, so the line keeps saying
 *  the same thing over ground the skin never wrote a colour for.
 *
 *  The saturation half is not decoration, and deriving the line by value alone drops it: scaling
 *  a colour's channels together moves its value and leaves its saturation exactly where it was.
 *  The reference's own line is a touch more saturated than its ground -- #2e82b7 against #348cbf
 *  in the territory it edges (D:/new/ref IMG_3717), 0.749 of saturation against 0.728, a
 *  thirty-fifth up -- and that is the difference between a line that reads as the ground's own
 *  seam and one that reads as a shadow lying on it. The meadow boards take a fiftieth, desert and
 *  snow an eighth (skins.ts).
 *
 *  Cached per skin: a board asks for this once per tile per repaint and the answer never moves. */
const gridSay = new Map<string, { drop: number; sat: number }>();
function dropOf(sk: MapSkin): { drop: number; sat: number } {
  let d = gridSay.get(sk.key);
  if (!d) {
    const t = sk.top[0][0]!;
    d = { drop: val(t) - val(sk.grid), sat: sat(sk.grid) / Math.max(sat(t), 1e-6) };
    gridSay.set(sk.key, d);
  }
  return d;
}

/** The band along a hex's lower edges, `w` radii deep, as polygon points: the outer lower
 *  vertices, then the same pulled in toward the centre. Scaling a regular polygon moves every edge
 *  in by the same distance, so the band keeps an even depth. Pointy-top that is two edges (corners
 *  1..3); flat-top, on a board lying down (D186), the bottom edge and the two beside it (0..3). */
function lowerRim(r: number, w: number, flat: boolean): number[] {
  const o = hexPts(0, 0, r, flat), i = hexPts(0, 0, r - w, flat);
  const ks = flat ? [3, 2, 1, 0] : [3, 2, 1];
  const out: number[] = [];
  for (const k of ks) out.push(o[2 * k]!, o[2 * k + 1]!);
  for (const k of ks.reverse()) out.push(i[2 * k]!, i[2 * k + 1]!);
  return out;
}
function tileCtx(side: string, top: string, obst: boolean, grid: string | null, water: boolean, flat: boolean, edge: string | null) {
  return Pen.shared(`tile|${side}|${top}|${obst ? 1 : 0}|${grid ?? '-'}|${water ? 1 : 0}|${flat ? 1 : 0}|${edge ?? '-'}`, (p) => {
    p.hex(0, SIDE_H, TILE_R, side, null, 0.06, flat);
    p.hex(0, 0, TILE_R, top, null, 0.06, flat);
    if (water) {
      // a pond sunk into the board: a pale rim where it meets the bank, and two ripples, so it
      // reads as water and not as a flat blue-green hex
      p.hex(0, 0, TILE_R * 0.9, null, 'rgba(255,255,255,0.3)', 0.07, flat);
      p.hex(0.06, 0.1, TILE_R * 0.52, 'rgba(255,255,255,0.1)', null, 0.06, flat);
      p.line([-0.4, -0.18, 0.1, -0.24], 'rgba(255,255,255,0.4)', 0.07, 'round');
      p.line([-0.16, 0.26, 0.36, 0.2], 'rgba(255,255,255,0.28)', 0.06, 'round');
      return;
    }
    if (grid) {
      // outermost band last, so each one is drawn over the shallower one under it
      for (let k = RIM_N; k >= 1; k--) {
        p.poly(lowerRim(TILE_R, (TILE_R * RIM_W * k) / RIM_N, flat), vAdd(top, (RIM_D * (RIM_N + 1 - k)) / RIM_N));
      }
      // a territory's team colour, round the inside of the edge (D213)
      if (edge) p.hex(0, 0, TILE_R - EDGE_W / 2, null, edge, EDGE_W, flat);
      p.hex(0, 0, TILE_R, null, grid, GRID_W, flat);
    }
    if (obst) p.hex(0, 0, TILE_R * 0.94, 'rgba(60,40,20,0.05)', null, 0.06, flat);
  });
}

/** One match's ground look: which zone each tile is in, which tiles are ponds, which patch each
 *  fell in, all static for the match, and from them the drawing context a tile wears for its
 *  current owner. */
export class GroundLook {
  private skin: MapSkin = SKINS[0]!;
  /** Per tile: which band of the map it is in (0 home, 1 field, 2 the contested middle), and
   *  whether this skin paints it as water. Both static for the match. */
  private zone = new Int8Array(0);
  private water = new Uint8Array(0);
  /** Per tile, which of the three ground patches it fell in (PATCH_D). Static for the match. */
  private patch = new Int8Array(0);
  /** Flat-top hexes: the board is lying down (camera.ts `turned`, D186). */
  private flat = false;

  /** New match (or the board turned): the skin, and every tile's zone, pond and patch. */
  build(eng: Engine, flat = false): void {
    this.flat = flat;
    this.skin = groundSkin(eng.themeKey, eng.config.seed);
    const homes = TEAMS.map((tm) => eng.tiles[baseTile(tm)]!);
    this.zone = new Int8Array(eng.tiles.length);
    this.water = new Uint8Array(eng.tiles.length);
    this.patch = groundPatches(eng.tiles, eng.config.seed);
    for (const t of eng.tiles) {
      const d = Math.min(...homes.map((h) => hexDist(t.c, t.r, h.c, h.r)));
      this.zone[t.i] = d <= HOME_BAND ? 0 : d <= FIELD_BAND ? 1 : 2;
      // ponds take the place of the rocks (ice in the snow), never of open ground
      this.water[t.i] = this.skin.water && (t.obst === 'rock' || t.obst === 'ice') ? 1 : 0;
    }
  }

  /** The shared context a tile wears for its current owner. */
  ctxOf(t: Tile) {
    const sk = this.skin;
    const k = t.shade ? 1 : 0;
    const wet = this.water[t.i] ? sk.water : null;
    const th = wet || !TEAM_LINE[t.owner] ? undefined : teamLook(sk, t.owner);
    const ground = wet ? wet[0] : sk.top[this.zone[t.i]!]![k]!;
    const lift = wet ? 0 : PATCH_D[this.patch[t.i]!]!;
    // a territory keeps its own ground, zone and patch, lightly washed toward the team (D213)
    const base = th ? mix(ground, th.line, FILL_MIX) : ground;
    const top = vAdd(base, lift);
    // The grid line is a DISTANCE under the tile it edges, not a colour: it is mixed off this
    // tile's own top, zone and ground patch and all. A skin writes the number as a colour
    // against its home zone (skins.ts), which is only that zone's answer -- read back as a drop
    // and re-applied here it holds over the whole board. Measured on the rendered seed-2 frame,
    // a fixed `sk.grid` put the line 0.113 of value under the home country and 0.078 under the
    // middle of the map, against the 0.120 the reference holds everywhere; by the skins' own
    // arithmetic the contested middle, whose top is 0.082 lower than home's, got 0.039 -- a line
    // the eye cannot find, which is the board with no honeycomb in the middle of it. D110.
    const say = dropOf(sk);
    const grid = wet ? null : th ? th.grid : vSat(vAdd(base, lift - say.drop), say.sat);
    return tileCtx(wet ? wet[1] : sk.side, top, !!t.obst, grid, !!wet, this.flat, th ? th.top[k]! : null);
  }

  /** The guard leash's one dash. Which way it leans is the board's to decide, not a constant. A
   *  dark dash was picked when every board was light, and it is still right on sand; on the
   *  reference's own forest green (value 0.44, D91) it is a dark line on a dark field and simply
   *  is not there. So it takes the home band's value and goes the other way -- a pale dash over a
   *  dark board, a dark one over a light board. */
  leashInk(): string {
    const pale = val(this.skin.top[0][0]) < 0.6;
    return pale ? 'rgba(226,236,230,0.17)' : 'rgba(36,24,10,0.15)';
  }
}
