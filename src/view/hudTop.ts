// The match's top bar (D144, the clock D148): the two army badges, the plaque with the time left
// and the tug bar of tiles held, laid out by hudFx.ts topLayout and moved by its time functions.
//
// WHAT THE REFERENCE DOES AND WHAT WAS TAKEN (D:/new/ref, every match screenshot): one loud thing,
// the clock, in a dark slot with a lighter frame; a thick tug bar whose two ends carry big white
// outlined numbers; the two colours lit toward the place they meet, and that place drawn as a
// slanted streak of light; every part smooth, glossy on top and inside a thick dark outline. Taken
// as it is since D148 (the first cut was cel-shaded wood, and the player found it ugly): the plaque
// is the gold pill's polished frame round a dark sunk slot (the bottom bar's loud thing wears the
// same), the tug bar's two fills are smooth gradients under a gloss, and the badges are glossy team
// discs in the same polished ring (viewConst.ts CHROME). The streak is a thin line with a soft halo, not a lightning bolt: the player has
// twice turned thick glowing rings down (D142), so every effect here is thin, short and small.
//
// MOTION, ALL OF IT RESTRAINED AND ALL OF IT IN TIME RATHER THAN FRAMES (hudFx.ts):
// - a badge pops when its army grows and dips a little when it shrinks;
// - a tile count pops when it goes up; the split glides to its new place and throws a few sparks
//   toward the side giving ground while it moves;
// - the clock goes gold for the last minute, and the moment that begins the plaque lights and a
//   sheen runs along the bar;
// - the last ten seconds strike once a second, in red: the number and the plaque's rim.
// The battery saver (fx.ts fxMul 0.35, the lowest tier) keeps the beat and the flash, which say something, and
// drops the sparks, the halo and the sheen, which only decorate. Reduced motion (motion.ts) keeps
// the colours and the lights too and drops what moves: no pops, no sparks, no sheen, the clock does
// not swell on its beat and the split lands where it is going instead of gliding there.
//
// WHAT EACH PART COUNTS, SAID IN PICTURES (ui-fix B): a helmet chip under each badge (troops) and a
// tile with a pennant at each end of the bar (land held), in the offers' own cream stamp, and the
// first match also hangs a word under each for a few seconds (hudIntro.ts).

import { Container, Graphics, type FillGradient, type Text } from 'pixi.js';
import { T } from '../shared/i18n';
import { enemyOf, PHASE_PLAY, siegeLevel, siegePct, unitCap } from '../sim/rules';
import type { Engine } from '../sim/engine';
import type { Num } from './digits';
import { DrawSig } from './drawSig';
import { snapPx } from './digits';
import { hexA } from './color';
import { fxAmbient, fxMul } from './fx';
import type { Frame } from './frame';
import { beat, BAR_RIM, clockText, FLASH_S, glide, lastFlash, LAST_S, PLAQUE_BEZEL, timeClock, topLayout, type TopLayout } from './hudFx';
import { IntroTags, OVERVIEW_CLEAR } from './hudIntro';
import { motion } from './motion';
import { Pop } from './pop';
import { ShapePool } from './shapePool';
import { Sparks } from './sparks';
import { hudGlyph } from './stamp';
import { fitAtLeast, fitWidth, grad, HUD_MIN_PX, liveGraphics, Pen, type LabelOpts, type Paint } from './pen';
import { CHROME, COL, teamCol, teamDark, teamLight, UI } from './viewConst';

/** The HUD's named text and number slots (hud.ts), which this bar draws its words and numbers in. */
export interface Slots {
  text(key: string, s: string, x: number, y: number, o: LabelOpts, show?: boolean): Text;
  num(key: string, s: string, x: number, y: number, o: LabelOpts, show?: boolean): Num;
}

/** A side whose army is at the troop cap: its count and a ring round its badge in this. */
const CAP_COL = COL.coin;
/** A badge's wooden ring, px. */
const RING = 3;
/** The streak where the two colours meet: its core and its halo. */
const STREAK = '#fff8dc';
const HALO = '#ffecaa';
/** A spark's colour (its alpha fades with its age). */
const SPARK = '#fff0be';
/** A spark off the split: a unit disc, scaled and faded as it flies (D189: shared, not redrawn). */
const sparkShape = () => Pen.shared('hudSpark', (p) => p.circle(0, 0, 1, SPARK));
/** How much a badge grows when its army does, and dips when it shrinks. */
const POP_UP = 0.12, POP_DOWN = -0.05;
/** A tile count's pop. */
const POP_TILES = 0.22;
/** A badge's helmet chip: its radius over the badge's, and the least it is drawn at (below it the
 *  mark cannot be told from a dot, and it is left out). */
export const CHIP_K = 0.42, CHIP_MIN = 4;
/** The glyphs' own vertical middles (offers.ts draws them about the origin, not centred on it). */
const HELM_MID = -0.095, TILE_MID = -0.02;
/** The land mark's height over the bar's, and where its centre sits in from the bar's end. */
const TILE_K = 1.2, TILE_IN = 0.6;
/** The clock turns red for its last seconds (and strikes on each, hudFx.ts beat). */
const HOT_COL_S = 10;

/** The gradients made for each side (a side's colours never change), so the bar does not spell out
 *  a new set of stops to look one up each time it is drawn. */
const sideGrads = new Map<string, FillGradient>();
const sideGrad = (key: string, make: () => FillGradient): FillGradient => {
  let g = sideGrads.get(key);
  if (!g) sideGrads.set(key, (g = make()));
  return g;
};
/** A side's fill, top to bottom: light, its own colour, dark. */
const teamGrad = (team: number) => sideGrad(`t${team}`, () => grad([[0, teamLight(team)], [0.42, teamCol(team)], [1, teamDark(team)]]));
/** A side's colour lit toward where the two meet: `rise` brightens left to right (own side, left of
 *  the split), else it fades (the foe's, right of it). */
const glowGrad = (team: number, rise: boolean) =>
  sideGrad(`g${team}${rise ? 'r' : 'f'}`, () => {
    const lit = hexA(teamLight(team), 0.45), none = hexA(teamLight(team), 0);
    return grad([[0, rise ? none : lit], [1, rise ? lit : none]], 'h');
  });

export class TopBar {
  /** Under the texts: the badges (static, each on its own so it can pop), then the plaque frame,
   *  the bar's fill (masked to its groove), then what plays over it. */
  readonly root = new Container();
  private badgeA = liveGraphics();
  private badgeB = liveGraphics();
  /** Each badge with its helmet chip, scaled together when it pops. */
  private boxA = new Container();
  private boxB = new Container();
  private helmA = new Graphics(hudGlyph('helm'));
  private helmB = new Graphics(hudGlyph('helm'));
  /** The land marks at the bar's two ends. */
  private landA = new Graphics(hudGlyph('tile'));
  private landB = new Graphics(hudGlyph('tile'));
  private intro = new IntroTags();
  /** Each live part is redrawn only when what it is drawn from changes (drawSig.ts): all four were
   *  cleared and rebuilt every frame, and most frames nothing on them moves. The plaque's frame and
   *  its lights are apart so the clock's beat does not rebuild the frame. */
  private frame = liveGraphics();
  private frameSig = new DrawSig();
  private flash = liveGraphics();
  private flashSig = new DrawSig();
  private fill = liveGraphics();
  private fillSig = new DrawSig();
  private fillMask = liveGraphics();
  private fillBox = new Container();
  /** The fill in a render group of its own, in the masked box (D191): it is redrawn on most frames
   *  of a glide, and a Graphics redrawn makes Pixi rebuild the draw list of its whole render group
   *  -- here that is the fill alone, not the whole HUD. */
  private fillGroup = new Container({ isRenderGroup: true });
  /** The bar's groove: drawn with the layout. */
  private groove = liveGraphics();
  /** The cap rings round the badges, redrawn only when they change. */
  private over = liveGraphics();
  private overSig = new DrawSig();
  /** The sparks off the split, moved and faded every frame. */
  private dots = new ShapePool();
  private L: TopLayout | null = null;
  private key = '';
  private eng: Engine | null = null;
  private units = [new Pop(), new Pop()];
  private tiles = [new Pop(), new Pop()];
  /** The split as drawn (own share of the tiles, 0..1), gliding to the true one. */
  private k = 0.5;
  private sparks = new Sparks();

  /** A badge drawn at the origin: a polished ring round a glossy team-coloured disc, lit from above,
   *  and (cr > 0) a dark chip of radius cr hung on its bottom edge for the helmet (TopBar.helmA/B). */
  private badge(p: Pen, r: number, team: number, cr: number): void {
    p.circle(0, 2.5, r + RING, 'rgba(10,5,2,0.55)');
    p.circle(0, 0, r + RING, grad(CHROME.frame), CHROME.line, 2);
    p.circle(0, 0, r, teamGrad(team), CHROME.line, 1.5);
    // a gloss over the disc's top, like the page's chips
    p.ellipse(0, -r * 0.48, r * 0.66, r * 0.36, grad(CHROME.gloss));
    if (cr > 0) {
      p.circle(0, r * 0.95, cr + 1.5, grad(CHROME.frame), CHROME.line, 1.2);
      p.circle(0, r * 0.95, cr, grad(CHROME.slot));
    }
  }

  constructor() {
    this.fillGroup.addChild(this.fill.g);
    this.fillBox.addChild(this.fillGroup);
    this.fillBox.mask = this.fillMask.g;
    this.boxA.addChild(this.badgeA.g, this.helmA);
    this.boxB.addChild(this.badgeB.g, this.helmB);
    this.root.addChild(this.boxA, this.boxB, this.frame.g, this.flash.g, this.fillBox, this.fillMask.g, this.groove.g, this.over.g, this.dots.root, this.intro.g, this.landA, this.landB);
  }

  /** What the bar lays out by; redrawn when the screen, the side or the board's lie changes. */
  layout(W: number, top: number, me: number, tab = false): TopLayout {
    const key = `${W}|${top}|${me}|${tab ? 1 : 0}`;
    if (this.L && key === this.key) return this.L;
    this.key = key;
    const L = (this.L = topLayout(W, top, tab));
    const cr = CHIP_K * L.r, chip = cr >= CHIP_MIN;
    this.badge(this.badgeA.p.clear(), L.r, me, chip ? cr : 0);
    this.badge(this.badgeB.p.clear(), L.r, enemyOf(me), chip ? cr : 0);
    this.boxA.position.set(L.la, L.by);
    this.boxB.position.set(L.ra, L.by);
    for (const h of [this.helmA, this.helmB]) {
      h.visible = chip;
      h.scale.set(cr * 1.8);
      h.position.set(0, L.r * 0.95 - HELM_MID * cr * 1.8);
    }
    const b = L.bar, R = b.h * 0.42;
    this.fillMask.p.clear().rrect(b.x, b.y, b.w, b.h, R, '#ffffff');
    // the groove the bar sits in: a dark rim, its lower lip catching the light
    const GR = R + BAR_RIM, gp = this.groove.p.clear();
    gp.rrect(b.x - BAR_RIM, b.y - BAR_RIM, b.w + 2 * BAR_RIM, b.h + 2 * BAR_RIM, GR, null, CHROME.line, BAR_RIM);
    gp.rect(b.x + GR, b.y + b.h + BAR_RIM + 0.5, b.w - 2 * GR, 1, UI.lip);
    const tk = b.h * TILE_K, ty = b.y + b.h / 2 - TILE_MID * tk;
    this.landA.scale.set(tk);
    this.landB.scale.set(tk);
    this.landA.position.set(b.x + b.h * TILE_IN, ty);
    this.landB.position.set(b.x + b.w - b.h * TILE_IN, ty);
    return L;
  }

  /** `covered`: the card popup is up under the bar (Juice.cardUp). */
  draw(f: Frame, s: Slots, covered = false): void {
    const eng = f.eng, me = f.local, foe = enemyOf(me), dt = f.dt;
    const top = f.cam.hudTop, W = f.cam.W, cx = W / 2;
    const L = this.layout(W, top, me, f.cam.turned);
    const Tme = eng.team[me]!, Tfoe = eng.team[foe]!;
    const a = Tme.tiles, b = Tfoe.tiles;
    const target = a + b ? a / (a + b) : 0.5;
    if (eng !== this.eng) {
      // a new match (or a replay jumped): nothing pops, the split starts where it is
      this.eng = eng;
      for (const p of [...this.units, ...this.tiles]) p.last = null;
      this.k = target;
      this.sparks.clear();
      this.intro.reset();
    }
    const calm = motion.reduce();
    // the battery saver is the tier with no decoration (fx.ts fxAmbient, as the board's AmbientLayer
    // reads it); low keeps the decorations at fewer sparks
    const amb = fxAmbient() > 0 ? 1 : 0, mul = amb > 0 && !calm ? fxMul() : 0;

    // the match as of its last playing tick: the limit falls a whole number of siege steps past the
    // siege, so the bell's own tick is also a step, and the cap and the surcharge would tick up
    // just as play stops
    const lastT = Math.min(eng.elapsed(), eng.limitAt - 1);
    // ---- the badges
    const cap = unitCap(lastT, eng.siegeAt);
    this.units[0]!.see(Tme.units, POP_UP, POP_DOWN);
    this.units[1]!.see(Tfoe.units, POP_UP, POP_DOWN);
    const ka = this.units[0]!.tick(dt), kb = this.units[1]!.tick(dt);
    this.boxA.scale.set(ka);
    this.boxB.scale.set(kb);
    const nfs = L.r * 0.95;
    const side = (key: string, n: number, x: number, k: number) => {
      s.num(key, String(n), x, L.by, { size: nfs, color: n >= cap ? CAP_COL : '#fff', weight: 900 }).scale.set(k);
    };
    side('me', Tme.units, L.la, ka);
    side('foe', Tfoe.units, L.ra, kb);
    // the count goes gold while a side is full, and a thin ring round its badge (overlay)
    const capA = Tme.units >= cap, capB = Tfoe.units >= cap;

    // ---- the plaque: what it is, quiet, then the time left, loud
    const playing = eng.phase === PHASE_PLAY && eng.elapsed() > 0;
    const c = timeClock(playing ? eng.elapsed() - 1 + f.alpha : eng.elapsed(), eng.limitAt);
    const hit = beat(c), fl = lastFlash(c);
    const P = L.plaque, ph = P.h, py = P.y, my = py + ph / 2;
    const padX = ph * 0.45, gap = ph * 0.34;
    const col = c.s <= HOT_COL_S ? COL.hurt : c.left <= LAST_S ? COL.coin : UI.cream;
    const ck = s.num('clock', clockText(c.s), 0, my, { size: ph * 0.88, color: col, weight: 900 });
    // The label is never drawn under HUD_MIN_PX (12 px on the smallest phone): where the plaque is
    // too low for that, or there is no room for it at that size, the time stands alone. Before, it
    // shrank with the rail to 8 px and then with fitWidth to half that.
    const lfs = Math.max(HUD_MIN_PX, ph * 0.48);
    const lb = s.text('tleft', T('timeLeft'), 0, my, { size: lfs, color: UI.dim, weight: 800, align: 'left' });
    let withLb = lfs <= ph * 0.9 && fitAtLeast(lb, P.w - 2 * padX - ck.width - 2 * gap - 1);
    // the siege surcharge, when there is one, beside the plaque: it is news and the label is not,
    // so where both will not fit at 12 px the label gives the surcharge its room
    const siege = siegeLevel(lastT, eng.siegeAt);
    const sfs = Math.max(HUD_MIN_PX, ph * 0.5);
    const sg = s.text('siege', siege ? T('siegeTag', { n: siegePct(lastT, eng.siegeAt) - 100 }) : '', 0, my, { size: sfs, color: COL.hurt, weight: 800, stroke: 'rgba(0,0,0,0.45)', align: 'left' }, !!siege);
    const plaqueW = (lbOn: boolean) => Math.min(P.w, 2 * padX + (lbOn ? lb.width + 2 * gap + 1 : 0) + ck.width);
    const sgRoom = (lbOn: boolean) => L.ra - L.r - RING - 6 - (cx + plaqueW(lbOn) / 2 + PLAQUE_BEZEL + 8);
    if (siege && withLb && !fitAtLeast(sg, sgRoom(true))) withLb = false;
    if (siege && !withLb && !fitAtLeast(sg, sgRoom(false))) fitWidth(sg, Math.max(1, sgRoom(false)));
    lb.visible = withLb;
    const lw = withLb ? lb.width + 2 * gap + 1 : 0;
    const pw = plaqueW(withLb);
    const px = cx - pw / 2;
    lb.position.set(px + padX, my);
    const divX = withLb ? px + padX + lb.width + gap : -1;
    ck.position.set(snapPx(px + padX + lw + ck.width / 2), snapPx(my));
    ck.scale.set(calm ? 1 : 1 + 0.12 * hit);
    this.plaque(px, py, pw, ph, divX, hit, fl, amb);
    sg.position.set(px + pw + PLAQUE_BEZEL + 8, my);

    // ---- the tug bar: tiles held, own side from the left
    const k0 = this.k;
    this.k = calm ? target : glide(this.k, target, dt, 7);
    const push = dt > 0 ? (this.k - k0) / dt : 0;
    const B = L.bar;
    this.bar(me, foe, push, fl, c.sinceLast / FLASH_S, calm ? 0 : amb, dt, mul);
    this.overlay(L, capA, capB, ka, kb);
    this.tiles[0]!.see(a, POP_TILES, 0);
    this.tiles[1]!.see(b, POP_TILES, 0);
    const ta = this.tiles[0]!.tick(dt), tb = this.tiles[1]!.tick(dt);
    // 12 px at least wherever the bar is a real bar (on a preview panel's sliver it follows the bar)
    const tfs = B.h >= HUD_MIN_PX ? Math.max(HUD_MIN_PX, B.h * 0.86) : B.h * 0.86, ty = B.y + B.h / 2 + 0.5;
    const tin = B.h * (TILE_IN + TILE_K * 0.36) + 3;
    s.num('tugA', String(a), B.x + tin, ty, { size: tfs, color: '#fff', weight: 900, align: 'left' }).scale.set(ta);
    s.num('tugB', String(b), B.x + B.w - tin, ty, { size: tfs, color: '#fff', weight: 900, align: 'right' }).scale.set(tb);
    // the first match's words under the badges and the bar (hudIntro.ts)
    this.intro.draw(s, L, W, top, dt, playing, f.cam.canZoom ? OVERVIEW_CLEAR : 4, covered);
  }

  /** The plaque round the clock: the gold pill's polished frame round a dark sunk slot, a thin rule
   *  between the label and the time; it strikes on the hot seconds and lights as the last minute
   *  begins. */
  private plaque(x: number, y: number, w: number, h: number, divX: number, hit0: number, fl0: number, amb: number): void {
    const B = PLAQUE_BEZEL, R = h * 0.3;
    if (this.frameSig.start().add(x).add(y).add(w).add(h).add(divX).changed()) {
      const p = this.frame.p.clear();
      p.rrect(x - B, y - B + 2, w + 2 * B, h + 2 * B, R + B, 'rgba(10,5,2,0.55)');
      p.rrect(x - B, y - B, w + 2 * B, h + 2 * B, R + B, grad(CHROME.frame), CHROME.line, 1.5);
      p.rrect(x, y, w, h, R, grad(CHROME.slot), CHROME.line, 1);
      // the light caught on the slot's lower lip
      p.rect(x + R, y + h - 1.5, w - 2 * R, 1, 'rgba(243,214,164,0.18)');
      if (divX >= 0) p.rect(divX, y + h * 0.24, 1, h * 0.52, 'rgba(243,214,164,0.24)');
    }
    const hit = hit0 > 0.01 ? hit0 : 0, fl = fl0 > 0.01 ? fl0 : 0, ring = fl > 0 && amb > 0;
    if (!this.flashSig.start().add(x).add(y).add(w).add(h).add(hit).add(fl).add(ring).changed()) return;
    const p = this.flash.p.clear();
    // the beat: a red wash in the slot and the frame's rim lit, for a third of a second
    if (hit > 0) {
      p.a = 0.18 * hit;
      p.rrect(x, y, w, h, R, '#f87171');
      p.a = 0.9 * hit;
      p.rrect(x - B, y - B, w + 2 * B, h + 2 * B, R + B, null, '#fca5a5', 1.4);
    }
    // the last minute beginning: the slot lights up and fades
    if (fl > 0) {
      p.a = 0.3 * fl;
      p.rrect(x, y, w, h, R, '#fff4d2');
      p.a = 0.55 * fl;
      if (ring) p.rrect(x - B - 1.5, y - B - 1.5, w + 2 * B + 3, h + 2 * B + 3, R + B + 1.5, null, HALO, 1.5);
    }
    p.a = 1;
  }

  /** The tug bar: the two glossy fills meeting at a slanted streak, the sparks the streak throws
   *  while it moves (drawn by overlay), the sheen as the last minute begins. `sweep`: 0..1 across the sheen. */
  private bar(me: number, foe: number, push: number, fl: number, sweep: number, amb: number, dt: number, mul: number): void {
    const { x, y, w, h } = this.L!.bar;
    // the split to a quarter px (the canvas draws at twice the screen's px at most), so the long
    // tail of its glide does not redraw the bar for moves no one can see
    const sx = Math.round((x + w * this.k) * 4) / 4, sl = h * 0.32;
    // sparks off the split, thrown into the side giving ground
    this.sparks.update(dt, sx, y + h / 2, h, push, mul);
    // the streak: a halo that swells while the split moves, a thin bright core
    const glow = Math.min(1, 0.45 + Math.min(1, Math.abs(push) * 8) * 0.55 + fl * 0.5);
    const halo = amb > 0 ? Math.round(glow * 64) / 64 : -1, sheen = amb > 0 && fl > 0.01;
    const sig = this.fillSig.start().add(x).add(y).add(w).add(h).add(sx).add(me).add(foe).add(halo).add(sheen ? fl : -1).add(sheen ? sweep : -1);
    if (!sig.changed()) return;
    const p = this.fill.p.clear();
    /** The split's x at height yy: it leans, top to the right. */
    const at = (yy: number) => sx + sl * (1 - (2 * (yy - y)) / h);
    const band = (x0: number, x1: number, col: Paint) => p.poly([x0 + at(y) - sx, y, x1 + at(y) - sx, y, x1 + at(y + h) - sx, y + h, x0 + at(y + h) - sx, y + h], col);
    p.rect(x, y, w, h, teamGrad(foe));
    p.poly([x, y, at(y), y, at(y + h), y + h, x, y + h], teamGrad(me));
    // each colour lit toward where they meet, smoothly
    const d = h * 3.2;
    band(sx - d, sx, glowGrad(me, true));
    band(sx, sx + d, glowGrad(foe, false));
    // a gloss over the top of both, the groove's shadow under its top edge
    p.rect(x, y + h * 0.06, w, h * 0.4, grad(CHROME.gloss));
    p.rect(x, y, w, Math.max(1.5, h * 0.1), 'rgba(0,0,0,0.3)');
    if (halo >= 0) {
      p.a = 0.42 * halo;
      band(sx - h * 0.3, sx + h * 0.3, HALO);
      p.a = 1;
    }
    band(sx - 0.9, sx + 0.9, STREAK);
    // the last minute beginning: one sheen along the bar, left to right
    if (sheen) {
      const hx = x - h + (w + 2 * h) * Math.min(1, sweep);
      p.a = 0.32 * fl;
      p.poly([hx - h * 0.2, y, hx + h * 0.6, y, hx + h * 0.2, y + h, hx - h * 0.6, y + h], '#ffffff');
      p.a = 1;
    }
  }

  /** What plays over the bar and the badges: a gold ring round a badge whose army is at the cap
   *  (an army there trains nothing more, so a barracks bought now is gold thrown away; the rule
   *  itself is said once, hints.ts), and the sparks off the split. */
  private overlay(L: TopLayout, capA: boolean, capB: boolean, ka: number, kb: number): void {
    const h = L.bar.h, list = this.sparks.list;
    const dots = this.dots, ctx = sparkShape();
    dots.begin();
    for (const sp of list) {
      const u = sp.age / sp.life, r = Math.max(0.6, h * 0.09 * (1 - u * 0.5));
      dots.take(ctx, sp.x, sp.y, 0, r, r, 1 - u);
    }
    dots.end();
    const sig = this.overSig.start().add(L.la).add(L.ra).add(L.by).add(L.r).add(h).add(capA ? ka : 0).add(capB ? kb : 0);
    if (!sig.changed()) return;
    const o = this.over.p.clear();
    if (capA) o.circle(L.la, L.by, (L.r + RING + 2) * ka, null, CAP_COL, 2);
    if (capB) o.circle(L.ra, L.by, (L.r + RING + 2) * kb, null, CAP_COL, 2);
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
