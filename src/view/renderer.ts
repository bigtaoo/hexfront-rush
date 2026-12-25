// The renderer: one Pixi stage over the sim, read-only. The sim is integer fixed point stepped at
// 30 Hz; the view runs at display rate and draws every mobile entity at lerp(last tick, this
// tick, alpha). Effects, floaters, damage numbers and coins live here (fed by sim events through
// eventFx.ts) and use Math.random freely: none of it can reach the sim. The map is drawn from the local team's side
// (the red side sees it flipped top to bottom, sprites upright).
//
// The world container carries the camera (zoom and offset, plus the screen shake); under it the
// layers go ground, its litter (decor.ts), offer cards, tap marker, y-sorted sprites, the clouds'
// shadows (ambient.ts), projectiles and effects, and the birds and motes over all of it. Over it,
// in screen pixels: the overview button, the castle's edge glow (alerts.ts), the HUD, the overlays
// and the 金币不足 slip on the gold pill.

import { Container, type Application } from 'pixi.js';
import { GOLD_SHAKE, GOLD_SHAKE_LIGHT } from './alerts';
import { CastleEdge } from './castleEdge';
import { GoldSlip } from './goldSlip';
import type { Engine } from '../sim/engine';
import type { Tile } from '../sim/map';
import { TEAM_BLUE } from '../sim/rules';
import type { SimEvent } from '../sim/types';
import { AmbientLayer } from './ambient';
import { Camera } from './camera';
import { DebugLayer } from './debugLayer';
import { EffectLayer } from './effects';
import { EventFx } from './eventFx';
import { Juice, type DrawUi, type Frame, type Vis } from './frame';
import { DecorLayer } from './decor';
import { groundBg, GroundLayer } from './ground';
import { OverviewBtn } from './overview';
import { Hud, type Status } from './hud';
import { LightLayer } from './light';
import { LOOK_B } from './lookB';
import { OfferLayer } from './offers';
import { Overlays, type BannerOpts, type CardPop } from './overlays';
import { setDigitDensity } from './digits';
import { SHAKE_DECAY, shakePx } from './shake';
import { SpriteLayer } from './sprites';
import { TableLayer } from './table';
import { COL, teamLight, type Pt } from './viewConst';

export class Renderer {
  readonly cam = new Camera();
  readonly juice = new Juice();
  /** The board, its own render group (D189): the HUD and the overlays redraw often (the score bar,
   *  a number counting), and each redraw used to make Pixi rebuild the draw list of everything on
   *  the stage, the whole board with it. Apart, the board's list is rebuilt only for its own changes. */
  private world = new Container({ isRenderGroup: true });
  private table = LOOK_B ? new TableLayer() : null;
  private ground = new GroundLayer();
  private decor = new DecorLayer();
  private offers = new OfferLayer();
  private effects = new EffectLayer();
  private sprites = new SpriteLayer();
  private ambient = new AmbientLayer();
  private ovBtn = new OverviewBtn();
  private hud = new Hud(this.juice);
  private light = LOOK_B ? new LightLayer() : null;
  private overlays = new Overlays(this.juice);
  private goldSlip = new GoldSlip();
  private castleEdge = new CastleEdge();
  /** What each sim event shows on the field (eventFx.ts). */
  readonly events = new EventFx(this.cam, this.juice, this.effects, this.overlays, this.castleEdge);
  /** The rails' heights last published to the page as CSS variables. */
  private cssRails = '';
  /** The replay's debug overlay (debugLayer.ts), off unless app/watchCtl.ts turns it on. */
  readonly debug = new DebugLayer();
  /** Set by the app: a troop of `team` just reached the board. The sim says a troop exists the
   *  instant it is trained, but the view keeps it in the air for BIRTH_TOTAL, so the cue belongs
   *  here and not on the event. */
  onLand: ((team: number, unit: string) => void) | null = null;
  private eng: Engine | null = null;
  /** The camera's tile positions the board was last drawn from (layOut). */
  private laid: readonly Pt[] | null = null;
  private local = TEAM_BLUE;
  private time = 0;
  /** The `wall` seconds drawn (none while a solo game is paused; an online one runs on), for the
   *  sounds' throttles: they are for the ear, not the sim's pace. */
  private wallTime = 0;
  /** What is on screen and what is drawn this frame: one of each, refilled every frame. */
  private readonly vis: Vis = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private readonly frame: Frame;

  constructor(private readonly app: Application) {
    this.frame = { eng: null as unknown as Engine, alpha: 0, dt: 0, time: 0, ui: {}, cam: this.cam, vis: this.vis, local: this.local };
    if (this.table) this.world.addChild(this.table.root);
    this.world.addChild(this.ground.root, this.decor.root, this.offers.root, this.effects.under, this.sprites.birth.under, this.sprites.root, this.ambient.low, this.offers.tags, this.sprites.birth.root, this.effects.root, this.ambient.high, this.debug.root);
    // a troop landing out of its birth light spends the same ring and sparks as any other impact
    this.sprites.birth.land = (x, y, team, unit) => {
      this.effects.ring(x, y, 0.35, teamLight(team));
      this.effects.burst(x, y, COL.coin, 6);
      this.onLand?.(team, unit);
    };
    app.stage.addChild(this.world, this.ovBtn.root, this.castleEdge.root, this.hud.root, this.overlays.root, this.goldSlip.root);
    if (this.light) {
      // the sand's grain lies on the ground, over it and under everything that stands on it
      this.world.addChildAt(this.light.grain, this.world.getChildIndex(this.ground.root) + 1);
      app.stage.addChildAt(this.light.screen, 1);
    }
    this.resize();
  }

  // ---------- what main and the input code read and set ----------
  get status(): Status | null {
    return this.hud.status;
  }
  set status(s: Status | null) {
    this.hud.status = s;
  }
  get card(): CardPop | null {
    return this.overlays.card;
  }
  set card(c: CardPop | null) {
    this.overlays.card = c;
  }
  get hint(): string | null {
    return this.overlays.hint;
  }
  set hint(h: string | null) {
    this.overlays.hint = h;
  }
  get guide(): Tile | null {
    return this.overlays.guide;
  }
  set guide(t: Tile | null) {
    this.overlays.guide = t;
  }
  get goal(): Tile | null {
    return this.overlays.goal;
  }
  set goal(t: Tile | null) {
    this.overlays.goal = t;
  }

  /** Point the view at an engine, seen from `local`'s side. */
  setView(eng: Engine, local: number): void {
    this.eng = eng;
    this.local = local || TEAM_BLUE;
    this.cam.setView(eng, this.local);
    this.app.renderer.background.color = groundBg(eng.themeKey, eng.config.seed);
    this.layOut(eng);
  }
  /** The board drawn from the camera's tile positions: on a new match, and again whenever the
   *  camera lays them out anew -- the board lying down or standing up as the screen turns or a match
   *  starts from the menu (camera.ts `turned`, D186). What is in flight is not carried across. */
  private layOut(eng: Engine): void {
    this.laid = this.cam.tv;
    this.ground.build(eng, this.cam);
    this.decor.build(eng, this.cam);
    this.table?.build(this.cam.tv, this.cam.turned);
    this.sprites.build(eng, this.cam);
    this.offers.reset();
    this.effects.reset();
  }
  /** The same match at another tick (a replay sought back or forth): the board and its pieces
   *  rebuilt from `eng`, the camera left where the viewer put it. */
  resync(eng: Engine): void {
    this.eng = eng;
    this.ground.build(eng, this.cam);
    this.decor.build(eng, this.cam);
    this.sprites.build(eng, this.cam);
    this.debug.clearTrail();
    this.reset();
  }
  /** Clears per-match juice. The camera is not juice, so it is left alone: a new match goes
   *  through `setView`, which resets the zoom and the scale together, and the online catch-up jump
   *  (matchLoop.ts) keeps the player looking where they were. Clearing `overview` and `zoomK` here left
   *  the drawn scale at the overview's - the glide in `Camera.update` only runs while `zoomK` is
   *  away from its goal, and this put both at 0 - so one lag spike stranded an online match zoomed
   *  out for good, with no panning. */
  reset(): void {
    this.events.reset();
    this.goldSlip.reset();
    this.castleEdge.reset();
    this.overlays.reset();
    this.effects.reset();
    this.offers.reset();
    this.juice.reset();
    this.hud.status = null;
  }
  resize(): void {
    this.cam.resize(this.app.screen.width, this.app.screen.height);
    this.light?.resize(this.cam.W, 0, this.cam.H);
  }

  // ---------- camera ----------
  panBy(dx: number, dy: number): void {
    this.cam.panBy(dx, dy);
  }
  screenToWorld(sx: number, sy: number): Pt {
    return this.cam.screenToWorld(sx, sy);
  }
  get overview(): boolean {
    return this.cam.overview;
  }
  /** Zoom out to the whole map, or back in (centred on `at`, a screen point, when given). */
  setOverview(on: boolean, at?: Pt): void {
    const v = at ? { x: (at.x - this.cam.ox) / this.cam.scale, y: (at.y - this.cam.oy) / this.cam.scale } : undefined;
    this.cam.setOverview(on, v);
  }
  /** A tap on the overview button: handled (true) or not on it (false). */
  overviewTap(sx: number, sy: number): boolean {
    if (!this.ovBtn.hit(sx, sy)) return false;
    this.cam.setOverview(!this.cam.overview);
    return true;
  }

  // ---------- juice ----------
  banner(text: string, opts?: BannerOpts): void {
    this.overlays.banner(text, opts);
  }
  /** The local player tapped this card: flip it now, before the sim confirms. */
  flipCard(ti: number): void {
    this.offers.flips.set(ti, 0);
  }
  markTile(ti: number): void {
    const v = this.cam.tv[ti];
    if (v) this.effects.markAt(v.x, v.y);
  }
  /** A buy refused for want of gold: the slip on the gold pill, and the pill's shake. `again`: a
   *  repeat tap inside the slip's window, which only gives a lighter shake. Returns whether the
   *  quiet repeat sound may play (throttled). */
  needGold(again: boolean): boolean {
    const J = this.juice;
    J.goldShake = again ? Math.max(J.goldShake, GOLD_SHAKE_LIGHT) : GOLD_SHAKE;
    return this.goldSlip.show(again, this.wallTime);
  }
  /** Whether a hit on the local castle since the last call wants its cue sound (and clears it). */
  takeCastleCue(): boolean {
    return this.events.takeCastleCue();
  }

  /** Visual reaction to one sim event (sound and UI flow stay in the app): eventFx.ts. */
  onEvent(e: SimEvent): void {
    this.events.on(e, this.eng, this.local, this.wallTime);
  }

  // ---------- frame ----------
  /** alpha: 0..1 between the last two ticks; wall: real seconds since the last frame (0 while
   *  paused), which the camera glides on; ui.demo: the menu's AI match, shown whole. clock.pace: the
   *  sim's pace (tickLoop.ts simPace), which the effects' clock runs at, so a 4× replay's damage
   *  numbers live as many ticks as at 1× instead of piling up; clock.paused: a match paused by the
   *  player, whose top bar stays up. */
  draw(eng: Engine, alpha: number, wall: number, ui: DrawUi = {}, clock: { pace?: number; paused?: boolean } = {}): void {
    const dt = wall * (clock.pace ?? 1);
    if (eng !== this.eng) this.setView(eng, this.local);
    const cam = this.cam, J = this.juice;
    if (cam.W !== this.app.screen.width || cam.H !== this.app.screen.height) this.resize();
    this.time += dt;
    this.wallTime += wall;
    cam.update(eng, wall, !!ui.demo);
    if (cam.tv !== this.laid) this.layOut(eng);
    this.publishRails();
    let sx = 0, sy = 0;
    // a stopped clock (a pause, a replay at speed 0) holds the board at rest, not mid-swing; what
    // is left of the shake plays on when it runs again
    if (J.shake > 0 && dt > 0) {
      const k = shakePx(J.shake);
      sx = Math.sin(this.time * 61) * k;
      sy = Math.cos(this.time * 53) * k;
      J.shake = Math.max(0, Math.min(1, J.shake) - dt * SHAKE_DECAY);
    }
    const s = cam.scale;
    const ex = cam.ox + sx, ey = cam.oy + sy;
    this.world.scale.set(s);
    this.world.position.set(ex, ey);
    // what is on screen, in view units, with margins for tall sprites (anchored at their foot)
    const vis = this.vis;
    vis.x0 = -ex / s - 1.3;
    vis.x1 = (cam.W - ex) / s + 1.3;
    vis.y0 = -ey / s - 1.0;
    vis.y1 = (cam.H - ey) / s + 1.9;
    setDigitDensity(this.app.renderer.resolution);
    const f = this.frame;
    f.eng = eng;
    f.alpha = alpha;
    f.dt = dt;
    f.time = this.time;
    f.ui = ui;
    f.local = this.local;
    this.events.flush();
    this.overlays.flushQueue(dt, this.events.placeQueued);
    this.ground.update(eng, dt);
    this.decor.update(eng);
    this.offers.draw(f);
    this.sprites.draw(f);
    this.effects.draw(f);
    this.ambient.update(f);
    this.debug.draw(f);
    this.ovBtn.draw(f, ui.look ?? false);
    this.castleEdge.draw(f);
    // Behind the menu the match is a backdrop: no bars, no hand (the menu has its own buttons).
    // A panel over a match is the same backdrop: the result card used to come up with the clock,
    // "wave in 15s", the gold pill and the quest box still lit around it. The pause menu is the one
    // panel that keeps them: a player pausing to think wants the clock and the score, and the veil
    // (index.html #pause) starts under the top bar (--hud-top, published below).
    const covered = !!ui.covered;
    this.hud.root.visible = !ui.demo && (!covered || !!clock.paused);
    this.ovBtn.root.visible = !covered;
    if (this.hud.root.visible) this.hud.draw(f);
    else J.goldPill = null;
    this.overlays.draw(f);
    this.goldSlip.draw(f, J.goldPill, this.overlays.hintBox);
  }

  /** The rails' heights as CSS variables on the page (--hud-top, --hud-bot, px), so a DOM panel can
   *  leave a rail uncovered. Written only when they change. */
  private publishRails(): void {
    // headless tests fake a document with no root element
    const st = typeof document === 'undefined' ? undefined : document.documentElement?.style;
    if (!st) return;
    const top = Math.round(this.cam.hudTop), bot = Math.round(this.cam.hudBot);
    const key = `${top}|${bot}`;
    if (key === this.cssRails) return;
    this.cssRails = key;
    st.setProperty('--hud-top', `${top}px`);
    st.setProperty('--hud-bot', `${bot}px`);
  }

  destroy(): void {
    this.goldSlip.destroy();
    this.castleEdge.destroy();
    this.overlays.destroy();
    this.hud.destroy();
    this.ovBtn.destroy();
    this.effects.destroy();
    this.ambient.destroy();
    this.sprites.destroy();
    this.ground.destroy();
    this.decor.destroy();
    this.table?.destroy();
    this.world.destroy({ children: true });
  }
}
