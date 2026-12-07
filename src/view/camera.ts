// The camera: screen layout (HUD bands, play area), the zoom, and the view point it glides to.
// Two zooms: play (about VIEW_HEXES x VIEW_ROWS on screen, the camera pans) and the overview (the
// whole map, nothing pans); `zoomK` glides between them. Where the whole map fits at play zoom
// there is only the one.
// View units: one hex radius = 1, y flipped for the red side so forward is always up -- or, on a
// screen wider than tall, the whole board turned a quarter so forward is always to the right (D186).

import type { Engine } from '../sim/engine';
import { FP, ticks } from '../sim/fixed';
import { baseTile } from '../sim/map';
import { enemyOf, INTRO_TICKS, PHASE_INTRO, TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { smoothstep } from './ease';
import { LOOK_B, LOOKB_VIEW } from './lookB';
import { MAP_X0, MAP_X1, SQRT3, SQUASH, TURNED, UPRIGHT, VIEW_FLIP_Y, VIEW_HEXES, VIEW_ROWS, type Bounds, type Pt } from './viewConst';

/** The menu's match: between play zoom (0) and the whole map (1); lookB's toys want a closer look. */
const DEMO_ZOOM = LOOK_B ? 0.45 : 1;
/** The menu backdrop: the board covers this much of the screen, the table frames the rest, and the
 *  zoom never goes further than COVER_MAX times the play zoom (very wide screens keep more table). */
const COVER_W = 0.8;
const COVER_H = 0.92;
const COVER_MAX = 1.8;
/** The two HUD bars are sized for a phone or bigger. On a screen too short for them they shrink
 *  together to this share of it, so there is always a play area left between them. Held sideways a
 *  phone is 360 px tall and the share was 0.45: nearly half the screen was rail, and the board --
 *  the thing the player actually plays -- was a strip between them. The slimmer rails above do
 *  most of that work; this is set so the shortest screen a player holds (272 px) still gets them
 *  whole, and only a frame shorter than that gives anything up. */
const BAR_SHARE = 0.38;
/** The play zoom never draws a cell wider than this many screen px (D151). VIEW_HEXES/VIEW_ROWS
 *  say how much board a SMALL screen shows -- they were set so a troop stays readable on a phone
 *  held sideways (a cell 39 px wide at 844x390) -- but taken alone they show the same ~9.5 rows on
 *  every screen, and a bigger screen only drew them bigger: 83 px cells at 1280x720, 129 px at
 *  1920x1080, the enemy's half of the board never on screen. Past this width the extra screen goes
 *  to more board instead: about 13 rows at 1280x720 and 20 of the 25 at 1920x1080, a troop still
 *  ~45 px tall. No phone reaches it (390x844 upright draws 53 px), so a phone is untouched. */
export const MAX_CELL_PX = 60;

/** A screen rectangle (px): something the menu draws over its backdrop. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The two HUD rails held sideways are sized by the screen's HEIGHT (ui-fix B): the portrait shares
 *  (0.072 / 0.088 of the height, capped at 68 / 78) were set for a tall phone, and on a 1280x720
 *  monitor they gave 52 / 63 px rails whose numbers read like a phone's on a screen twice its size.
 *  Sideways the shares are larger and the caps higher, so 1280x720 gets 65 / 76 px and 1920x1080
 *  84 / 96; a phone held sideways (390 high) still gets the 48 / 54 floor, which is what it had. */
export function railHeights(W: number, H: number): { top: number; bot: number } {
  const wide = W > H;
  return {
    top: Math.max(48, Math.min(wide ? 84 : 68, H * (wide ? 0.09 : 0.072))),
    bot: Math.max(54, Math.min(wide ? 96 : 78, H * (wide ? 0.105 : 0.088))),
  };
}

/** How much of a castle the menu's backdrop keeps in frame, out from its tile's centre (view
 *  units): its picture (buildingView.ts BASE_W x BASE_H, standing at TILE_FOOT) with its badge and
 *  shadow, and a little air. */
export const CASTLE_KEEP = { x: 1.05, up: 1.6, down: 0.8 } as const;
/** The share of the screen's height left clear above and below the two castles. */
const FRAME_PAD = 0.05;
/** How far the castles' frame may slide the board sideways (a share of the screen's width), and in
 *  how many steps each way it is tried. */
const SLIDE_MAX = 0.36, SLIDE_STEPS = 18;
/** A castle's on-screen box at a given frame. */
export function castleBox(c: Pt, W: number, H: number, f: { scale: number; x: number; y: number }): Rect {
  const sx = W / 2 + (c.x - f.x) * f.scale, sy = H / 2 + (c.y - f.y) * f.scale;
  return { x: sx - CASTLE_KEEP.x * f.scale, y: sy - CASTLE_KEEP.up * f.scale, w: 2 * CASTLE_KEEP.x * f.scale, h: (CASTLE_KEEP.up + CASTLE_KEEP.down) * f.scale };
}
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The menu's backdrop on a screen lying down (ui-fix B): a frame that has both castles in it, clear
 *  of what the menu draws over them (`avoid`). The cover zoom alone filled the screen with board but
 *  cut a 16:9 frame to the middle of the column, so the lobby of a game about taking the other
 *  castle showed neither. The board is a tall column, so the frame is set by the height: as close
 *  as both castles allow (never closer than `cap`), then, if a button sits on one, a little further
 *  out and/or slid sideways until none does, to where they have the most air round them. Null
 *  upright or on a frame too small to be worth it, where the cover zoom stays. */
export function castleFrame(W: number, H: number, castles: Pt[], avoid: Rect[], cap: number, beside: Rect[] = []): { scale: number; x: number; y: number } | null {
  if (W < H * 1.2 || H < 480 || castles.length < 2) return null;
  let top = Infinity, bot = -Infinity, cx = 0;
  for (const c of castles) {
    top = Math.min(top, c.y - CASTLE_KEEP.up);
    bot = Math.max(bot, c.y + CASTLE_KEEP.down);
    cx += c.x / castles.length;
  }
  const cy = (top + bot) / 2;
  const s0 = Math.min(cap, (H * (1 - 2 * FRAME_PAD)) / (bot - top));
  const clear = (f: { scale: number; x: number; y: number }): boolean =>
    castles.every((c) => {
      const b = castleBox(c, W, H, f);
      return b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H && !avoid.some((r) => overlaps(b, r));
    });
  // sideways room: from each castle to the screen's sides and to any part of the menu level with it
  const room = (f: { scale: number; x: number; y: number }): number => {
    let m = Infinity;
    for (const c of castles) {
      const b = castleBox(c, W, H, f);
      m = Math.min(m, b.x, W - b.x - b.w);
      for (const r of avoid) if (r.y < b.y + b.h && b.y < r.y + r.h) m = Math.min(m, Math.max(r.x - b.x - b.w, b.x - r.x - r.w));
    }
    return m;
  };
  // The lobby's signboard and buttons all down one side (the desktop lobby, D183): the whole board
  // goes in the empty part beside them, not just its two castles. A wide, tall window (a portal's
  // frame, 1805 x 855) had the menu's column level with neither castle, so nothing moved the board
  // and it stood in the middle of the screen, its right half under the menu.
  const side = besideSide(W, beside);
  // the empty part's two edges (screen px), and how far the board's column (MAP_X0..MAP_X1) sits
  // out of it (0 inside) and how much air it has to them (negative when it is wider than the part)
  const lo = side === 'left' ? Math.max(...beside.map((r) => r.x + r.w)) : 0;
  const hi = side === 'right' ? Math.min(...beside.map((r) => r.x)) : W;
  const column = (f: { scale: number; x: number; y: number }): { out: number; air: number } => {
    const l = W / 2 + (MAP_X0 - f.x) * f.scale, r = W / 2 + (MAP_X1 - f.x) * f.scale;
    return { out: Math.round(Math.max(0, lo - l) + Math.max(0, r - hi)), air: Math.min(l - lo, hi - r) };
  };
  for (let s = s0; s >= s0 * 0.6; s *= 0.94) {
    // of the slides that clear, the one with the most air round the castles: in the middle of the
    // empty part of the screen, not hard against the menu at the first offset that cleared it;
    // beside a one-sided lobby first the one with the least of the board out of the empty part,
    // then the most air round the board in it (as much over each side when it is too wide)
    let best: { scale: number; x: number; y: number } | null = null, bestOut = Infinity, bestRoom = -Infinity;
    for (let i = 0; i <= 2 * SLIDE_STEPS; i++) {
      const k = (i - SLIDE_STEPS) * (SLIDE_MAX / SLIDE_STEPS);
      const f = { scale: s, x: cx - (k * W) / s, y: cy };
      if (!clear(f)) continue;
      const col = side ? column(f) : { out: 0, air: Infinity };
      // a hair's preference for the middle, so equal room keeps the board centred
      const r = Math.min(room(f), col.air) - Math.abs(k) * 1e-3;
      if (col.out < bestOut || (col.out === bestOut && r > bestRoom)) {
        best = f;
        bestOut = col.out;
        bestRoom = r;
      }
    }
    if (best) return best;
  }
  // nothing clears the buttons: both castles on screen, the buttons over them
  return { scale: s0, x: cx, y: cy };
}

/** Which side of the screen the lobby's signboard and buttons (`beside`) all stand on, if they all
 *  stand on one: past the screen's middle on that side, with a share of the width to spare. */
export function besideSide(W: number, beside: readonly Rect[]): 'left' | 'right' | null {
  if (beside.length === 0) return null;
  if (beside.every((r) => r.x >= W * 0.4)) return 'right';
  if (beside.every((r) => r.x + r.w <= W * 0.6)) return 'left';
  return null;
}

/** Something that moves in the sim: its position now and a tick ago (FP). */
export interface Mobile {
  x: number;
  y: number;
  px: number;
  py: number;
}

export class Camera {
  W = 1;
  H = 1;
  hudTop = 48;
  hudBot = 54;
  availH = 1;
  viewCY = 0;
  fitScale = 1;
  playScale = 1;
  /** Screen pixels per view unit. */
  scale = 30;
  /** Screen position of the view origin (before shake). */
  ox = 0;
  oy = 0;
  /** The whole map is on screen: no camera motion, and nothing to zoom out to. */
  fitAll = true;
  /** The player asked for the whole map (the overview button, Space, a pinch). */
  overview = false;
  /** 0 = play zoom .. 1 = overview, gliding towards `overview`. */
  zoomK = 0;
  /** The scale at which the board fills the menu's screen, table.ts framing it (COVER_W / COVER_H). */
  coverScale = 1;
  /** Camera centre in view units; null = snap on the next frame. */
  cam: Pt | null = null;
  /** Where the player dragged or jumped to; null = follow the own castle. */
  camGoal: Pt | null = null;
  demo = false;
  local = TEAM_BLUE;
  flip = false;
  /** The board turned a quarter (D186): in a match on a play area wider than it is tall. The map
   *  is a 13 x 25 column, and stood upright on a 16:9 screen it filled a third of the width and
   *  left the rest to the table; lying along the screen, forward to the right, it fills it. The
   *  menu's backdrop stays upright: its board shares the screen with the lobby's column of buttons,
   *  and the part left to it is taller than wide (castleFrame). It is only how the board is drawn:
   *  the sim, the replays and an online peer never know. */
  turned = false;
  /** Per tile view position. A new array whenever the board is laid out again (a new match, the
   *  screen turning), which is how the layers that keep their own copy know to redo it. */
  tv: Pt[] = [];
  /** The tiles' world positions (FP), kept to lay `tv` out again when the board turns. */
  private tiles: readonly Pt[] = [];
  /** What the menu draws over its backdrop (screen px; app/menuBoard.ts measures it). */
  demoAvoid: Rect[] = [];
  /** The lobby's signboard and buttons alone (screen px): when they all stand to one side, the whole
   *  board goes in the empty part beside them (castleFrame, D183). */
  demoBeside: Rect[] = [];
  /** The menu's backdrop frame while it has both castles in it (castleFrame); null = the cover zoom. */
  private frame: { scale: number; x: number; y: number } | null = null;

  setView(eng: Engine, local: number): void {
    this.local = local || TEAM_BLUE;
    this.flip = this.local === TEAM_RED;
    this.tiles = eng.tiles;
    this.tv = this.tiles.map((t) => this.view(t.x, t.y));
    this.cam = null;
    this.camGoal = null;
    this.overview = false;
    this.zoomK = 0;
    // The zoom is reset, so the scale drawn from it has to be too. The glide in `update` only runs
    // while zoomK is away from its goal, and both are 0 here: a match begun straight from the
    // result screen with the overview still open would otherwise be played out at the overview's
    // scale, with no panning, until the next resize.
    this.setScale(this.zoomScale());
  }

  /** The overview is worth having: the play zoom leaves part of the map off screen. */
  get canZoom(): boolean {
    return !this.demo && this.playScale > this.fitScale * 1.05;
  }
  /** Zoom out to the whole map, or back in (centred on `at`, a view point, when given). */
  setOverview(on: boolean, at?: Pt): void {
    if (on && !this.canZoom) return;
    this.overview = on;
    if (!on && at) {
      const c = this.clamp(this.playScale, at.x, at.y);
      this.camGoal = c;
    }
  }

  /** The map's extent in view units, as the board lies now. */
  get bounds(): Bounds {
    return this.turned ? TURNED : UPRIGHT;
  }
  /** How far up the board a world y is (world units): y itself, turned over for the red side. */
  private fwd(y: number): number {
    return this.flip ? VIEW_FLIP_Y - y : y;
  }
  /** World units -> view units, into `out`. Upright the board's y runs down the screen and carries
   *  its foreshortening (viewConst.ts SQUASH); turned (D186) it runs across, the far end on the
   *  right, and its x runs down the screen in its place. */
  private place(out: Pt, x: number, y: number): Pt {
    const g = this.fwd(y);
    if (this.turned) {
      out.x = VIEW_FLIP_Y - g;
      out.y = x * SQUASH;
    } else {
      out.x = x;
      out.y = g * SQUASH;
    }
    return out;
  }
  /** View units -> world units: `place` undone (the flip is its own inverse; the squash is not). */
  unview(vx: number, vy: number): Pt {
    return this.turned ? { x: vy / SQUASH, y: this.fwd(VIEW_FLIP_Y - vx) } : { x: vx, y: this.fwd(vy / SQUASH) };
  }
  /** The view correction for a height the sim bakes into world y (a projectile flies at
   *  `y - height`: PROJ.launchDy over the shooter, aimDy over the target), x and y apart so a
   *  shot a frame costs no allocation. The sim moved the point a height's worth up the board; on
   *  the screen it must go up the SCREEN, foreshortened like the rest of the ground. Upright on the
   *  blue side that is already where it went; the red side's flip turns it down, under the body,
   *  so it is put back up: twice over (D139). Turned, up the board is sideways, so it is moved back
   *  across and then up (D186). */
  liftX(h: number): number {
    return this.turned ? (this.flip ? h : -h) / FP : 0;
  }
  liftY(h: number): number {
    return this.turned ? (-h * SQUASH) / FP : this.flip ? (-2 * h * SQUASH) / FP : 0;
  }
  /** A world point (FP) with a height `h` baked into its y, as view units in `out`, lifted. */
  air(out: Pt, x: number, y: number, h: number): Pt {
    this.place(out, x / FP, y / FP);
    out.x += this.liftX(h);
    out.y += this.liftY(h);
    return out;
  }
  /** World fixed point -> view units; into `out` when given (a per-frame caller's scratch point). */
  view(x: number, y: number, out: Pt = { x: 0, y: 0 }): Pt {
    return this.place(out, x / FP, y / FP);
  }
  /** Interpolated view position of a mobile (px/py = last tick, x/y = this tick); into `out` when
   *  given: the sprite layer asks for every troop every frame (D189). */
  lerpPos(e: Mobile, alpha: number, out: Pt = { x: 0, y: 0 }): Pt {
    return this.place(out, (e.px + (e.x - e.px) * alpha) / FP, (e.py + (e.y - e.py) * alpha) / FP);
  }
  /** Which way a world step (dx, dy, any unit) goes across the screen, unforeshortened: + right. */
  stepX(dx: number, dy: number): number {
    return this.turned ? (this.flip ? dy : -dy) : dx;
  }
  /** Which way a world step goes down the screen, unforeshortened: + down, towards the camera. */
  stepY(dx: number, dy: number): number {
    return this.turned ? dx : this.flip ? -dy : dy;
  }

  resize(W: number, H: number): void {
    this.W = W;
    this.H = H;
    const { top, bot } = railHeights(W, H);
    // A thumbnail-sized frame (a portal's preview panel, a window dragged nearly shut) is shorter
    // than the two bars together. Taken as they are, the play area between them comes out negative
    // and so does every scale drawn from it: the board would be drawn mirrored and inside out, and
    // the camera clamp would collapse. The bars give way instead. Above about 270 px tall they
    // never do, so this changes nothing on a phone or a monitor.
    const squeeze = Math.min(1, (H * BAR_SHARE) / (top + bot));
    this.hudTop = top * squeeze;
    this.hudBot = bot * squeeze;
    const availH = Math.max(1, H - this.hudTop - this.hudBot - 8);
    const availW = Math.max(1, W - 12);
    this.turnTo(!this.demo && availW > availH);
    const b = this.bounds;
    const fit = Math.min(availW / (b.x1 - b.x0), availH / (b.y1 - b.y0));
    // at least so many hexes across the board and rows along it; turned, the rows run across the
    // screen and the hexes down it
    const vh = LOOK_B ? LOOKB_VIEW.hexes : VIEW_HEXES, vr = LOOK_B ? LOOKB_VIEW.rows : VIEW_ROWS;
    const along = 1.5 * vr + 1.5, across = SQRT3 * vh;
    const zoom = this.turned
      ? Math.min(availW / along, availH / (across * SQUASH))
      : Math.min(availW / across, availH / (along * SQUASH));
    this.fitScale = fit;
    this.playScale = Math.max(fit, Math.min(zoom, MAX_CELL_PX / SQRT3));
    this.availH = availH;
    this.viewCY = this.hudTop + 4 + availH / 2;
    // the backdrop's own cap stays on the uncapped zoom: a big screen's menu still fills with board
    const cover = Math.max((W * COVER_W) / (b.x1 - b.x0), (H * COVER_H) / (b.y1 - b.y0));
    this.coverScale = Math.min(cover, Math.max(fit, zoom) * COVER_MAX);
    this.setScale(this.zoomScale());
  }
  /** Lays the board upright or turned. The tiles move, so `tv` is laid out again (a new array: the
   *  renderer rebuilds what was drawn from the old one), and the camera's centre and the point the
   *  player dragged to are carried across through the world, so the same ground stays in view. */
  private turnTo(turned: boolean): void {
    if (turned === this.turned) return;
    const cam = this.cam && this.unview(this.cam.x, this.cam.y);
    const goal = this.camGoal && this.unview(this.camGoal.x, this.camGoal.y);
    this.turned = turned;
    this.tv = this.tiles.map((t) => this.view(t.x, t.y));
    this.cam = cam && this.place(cam, cam.x, cam.y);
    this.camGoal = goal && this.place(goal, goal.x, goal.y);
  }
  /** The scale for the current zoomK (eased, geometric between the two zooms). The menu's backdrop
   *  also fills its screen: the map is a tall column, so at the demo zoom alone the table took half
   *  of a 16:9 opening frame. */
  private zoomScale(): number {
    const s = this.playScale * Math.pow(this.fitScale / this.playScale, smoothstep(this.zoomK));
    if (!this.demo) return s;
    return this.frame ? this.frame.scale : Math.max(s, this.coverScale);
  }
  private setScale(sc: number): void {
    this.scale = sc;
    this.fitAll = sc <= this.fitScale * 1.02;
    if (this.cam) this.placeCamera(this.cam.x, this.cam.y);
  }

  /** A camera centre kept on the map at a given scale. */
  private clamp(scale: number, x: number, y: number): Pt {
    const hw = this.W / 2 / scale, hh = this.bandH / 2 / scale, b = this.bounds;
    x = b.x1 - b.x0 <= 2 * hw ? (b.x0 + b.x1) / 2 : Math.max(b.x0 + hw, Math.min(b.x1 - hw, x));
    y = b.y1 - b.y0 <= 2 * hh ? (b.y0 + b.y1) / 2 : Math.max(b.y0 + hh, Math.min(b.y1 - hh, y));
    return { x, y };
  }
  /** The band the map is drawn in: a match keeps it between the HUD bars, the menu's backdrop has
   *  the whole screen (the menu draws its own buttons over it). */
  private get bandH(): number {
    return this.demo ? this.H : this.availH;
  }
  private get bandCY(): number {
    return this.demo ? this.H / 2 : this.viewCY;
  }
  /** Clamp a camera centre to the map and derive the screen offsets from it. */
  placeCamera(x: number, y: number): void {
    // the castles' frame may slide the board off its middle, past where the clamp would stop it
    if (!(this.demo && this.frame)) ({ x, y } = this.clamp(this.scale, x, y));
    this.cam = { x, y };
    this.ox = this.W / 2 - x * this.scale;
    this.oy = this.bandCY - y * this.scale;
  }
  /** `lead` view units up the board from `p`: up the screen and foreshortened (1.6 raw would be
   *  1.23 rows of lead where it used to be 1.07), or, turned, to the right and not (D186). */
  private ahead(p: Pt, lead: number): Pt {
    return this.turned ? { x: p.x + lead, y: p.y } : { x: p.x, y: p.y - lead * SQUASH };
  }
  /** The enemy castle for the first beat of the intro, then a little ahead of the own castle
   *  (forward is always up the board, `ahead`), then wherever the player dragged it or zoomed back
   *  in on (a tap in the overview). */
  private goal(eng: Engine): Pt {
    const me = this.local;
    if (eng.phase === PHASE_INTRO && eng.introT > INTRO_TICKS - ticks(1.3)) return this.tv[baseTile(enemyOf(me))]!;
    if (eng.phase === PHASE_INTRO || !this.camGoal) {
      const b = this.tv[baseTile(me)]!;
      if (LOOK_B && eng.phase !== PHASE_INTRO) {
        // lookB: the middle of the own buildings (the castle counts thrice), a little ahead
        let sx = b.x * 3, sy = b.y * 3, n = 3;
        for (const bd of eng.blds) {
          if (bd.team !== me || bd.hp <= 0) continue;
          const v = this.tv[bd.tile]!;
          sx += v.x;
          sy += v.y;
          n++;
        }
        return this.ahead({ x: sx / n, y: sy / n }, 1.6);
      }
      return this.ahead(b, 2.2);
    }
    return this.camGoal;
  }
  /** The menu's match: where the troops are (their middle), drifting slowly; the map's middle
   *  while there are none. */
  private demoGoal(eng: Engine): Pt {
    let sx = 0, sy = 0, n = 0;
    for (const u of eng.units) {
      if (u.hp <= 0) continue;
      sx += u.x;
      sy += u.y;
      n++;
    }
    const b = this.bounds;
    if (!n) return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
    return this.view(sx / n, sy / n);
  }
  /** The menu's backdrop frame on this screen, from the two castles' tiles (see castleFrame). */
  private castleFrame(): { scale: number; x: number; y: number } | null {
    const a = this.tv[baseTile(TEAM_BLUE)], b = this.tv[baseTile(TEAM_RED)];
    return a && b ? castleFrame(this.W, this.H, [a, b], this.demoAvoid, this.coverScale, this.demoBeside) : null;
  }
  /** Drag the map by a screen-pixel delta: the camera follows the finger 1:1. */
  panBy(dx: number, dy: number): void {
    if (!this.cam || this.fitAll) return;
    this.placeCamera(this.cam.x - dx / this.scale, this.cam.y - dy / this.scale);
    this.camGoal = { x: this.cam.x, y: this.cam.y };
  }
  update(eng: Engine, dt: number, demo: boolean): void {
    const was = this.frame;
    this.frame = demo ? this.castleFrame() : null;
    if (demo !== this.demo) {
      this.demo = demo;
      this.overview = false;
      this.zoomK = demo ? DEMO_ZOOM : 0;
      // the board may lie down or stand up for the match (`turned`), and every zoom with it; the
      // menu's frame is then taken again on the board as it now lies
      this.resize(this.W, this.H);
      this.frame = demo ? this.castleFrame() : null;
    } else if (demo && (this.frame || was) && this.cam) {
      // the menu's buttons moved (it rose into place, a panel opened) or the frame came or went:
      // glide to the new one rather than jump
      const want = this.zoomScale(), k = 1 - Math.exp(-dt * 4);
      const sc = Math.abs(want - this.scale) < 0.01 ? want : this.scale + (want - this.scale) * k;
      if (sc !== this.scale) this.setScale(sc);
    }
    if (!demo) {
      const want = this.overview ? 1 : 0;
      if (this.zoomK !== want) {
        const k = this.zoomK + (want - this.zoomK) * (1 - Math.exp(-dt * 9));
        this.zoomK = Math.abs(want - k) < 0.003 ? want : k;
        this.setScale(this.zoomScale());
      }
    }
    const g = this.frame ?? (demo ? this.demoGoal(eng) : this.goal(eng));
    if (!this.cam) {
      this.placeCamera(g.x, g.y);
      return;
    }
    const k = 1 - Math.exp(-dt * (this.frame ? 4 : demo ? 0.6 : eng.phase === PHASE_INTRO ? 2.2 : 5));
    this.placeCamera(this.cam.x + (g.x - this.cam.x) * k, this.cam.y + (g.y - this.cam.y) * k);
  }

  /** Screen pixel -> world fixed point (what the sim and worldToHex take). */
  screenToWorld(sx: number, sy: number): Pt {
    const w = this.unview((sx - this.ox) / this.scale, (sy - this.oy) / this.scale);
    return { x: Math.round(w.x * FP), y: Math.round(w.y * FP) };
  }
  /** View point -> screen pixel. */
  worldToScreen(x: number, y: number): Pt {
    return { x: this.ox + x * this.scale, y: this.oy + y * this.scale };
  }
}
