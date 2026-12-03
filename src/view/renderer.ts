// The renderer: one Pixi stage over the sim, read-only. The sim is integer fixed point stepped at
// 30 Hz; the view runs at display rate and draws every mobile entity at lerp(last tick, this
// tick, alpha). Effects, floaters, damage numbers and coins live here (fed by sim events) and use
// Math.random freely: none of it can reach the sim. The map is drawn from the local team's side
// (the red side sees it flipped top to bottom, sprites upright).
//
// The world container carries the camera (zoom and offset, plus the screen shake); under it the
// layers go ground, its litter (decor.ts), offer cards, tap marker, y-sorted sprites, the clouds'
// shadows (ambient.ts), projectiles and effects, and the birds and motes over all of it. Over it,
// in screen pixels: the overview button, the castle's edge glow (alerts.ts), the HUD, the overlays
// and the 金币不足 slip on the gold pill.

import { Container, type Application } from 'pixi.js';
import { T } from '../app/i18n';
import { GOLD_SHAKE, GOLD_SHAKE_LIGHT } from './alerts';
import { CastleEdge } from './castleEdge';
import { GoldSlip } from './goldSlip';
import type { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import type { Tile } from '../sim/map';
import { PROJ, TEAM_BLUE } from '../sim/rules';
import type { BurstKind, SimEvent } from '../sim/types';
import { AmbientLayer } from './ambient';
import { Camera } from './camera';
import { DebugLayer } from './debugLayer';
import { EffectLayer, floatBox } from './effects';
import { placeFloat, textW, type FloatBox, type LiveBox } from './floatLayout';
import { emitFx } from './fx';
import type { FxName } from './fxPresets';
import { Juice, type DrawUi, type Frame, type Vis } from './frame';
import { DecorLayer } from './decor';
import { groundBg, GroundLayer } from './ground';
import { OverviewBtn } from './overview';
import { Hud, type Status } from './hud';
import { LightLayer } from './light';
import { LOOK_B } from './lookB';
import { OfferLayer } from './offers';
import { dmgLook, Overlays, type BannerOpts, type CardPop } from './overlays';
import { setDigitDensity } from './digits';
import { kickShake, SHAKE_DECAY, shakePx } from './shake';
import { SpriteLayer } from './sprites';
import { TableLayer } from './table';
import { COL, teamLight, type Pt } from './viewConst';

/** What a burst of particles looks like, by what threw it. The sim names only the occasion
 *  (types.ts BurstKind) and the colour is picked here: a guard's white armour, a unit's spark in
 *  its side's colour, a building's grey dust, gold, and a claimed tile in its new owner's colour. */
/** The flat dots still left on a 'burst' event. A guard, a troop and a building falling are the
 *  picture particles of their own events now (guardDown, unitDown, bldDown: D138), so they are
 *  null here and their burst draws nothing. */
const BURST_COL: Record<BurstKind, ((team: number) => string) | null> = {
  guard: null,
  unit: null,
  rubble: null,
  gold: () => COL.coin,
  claim: teamLight,
};
/** What a projectile's landing looks like, by what it was (sim 'hit' carries the kind). */
const HIT_FX: Record<string, FxName> = {
  arrow: 'hitSpark', bolt: 'hitSpark', tower: 'hitSpark', stone: 'hitStone', orb: 'hitOrb', fire: 'hitFire',
};

/** How much gold one flying coin stands for, and the most a single payout ever sends. Seven mines
 *  used to send a coin each; the stream now carries the weight of the whole tick instead. */
const COIN_PER = 25, COIN_MAX = 8;

export class Renderer {
  readonly cam = new Camera();
  readonly juice = new Juice();
  private world = new Container();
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
  /** A hit on the local castle off screen asked for its cue (events.ts plays it). */
  private castleCue = false;
  /** The surge rate last called out (a payout says it only when it changes). */
  private lastSurge = 0;
  /** The rails' heights last published to the page as CSS variables. */
  private cssRails = '';
  /** The replay's debug overlay (debugLayer.ts), off unless app/watchCtl.ts turns it on. */
  readonly debug = new DebugLayer();
  /** Set by the app: a troop of `team` just reached the board. The sim says a troop exists the
   *  instant it is trained, but the view keeps it in the air for BIRTH_TOTAL, so the cue belongs
   *  here and not on the event. */
  onLand: ((team: number) => void) | null = null;
  private eng: Engine | null = null;
  private local = TEAM_BLUE;
  private time = 0;
  /** The `wall` seconds drawn (none while a solo game is paused; an online one runs on), for the
   *  sounds' throttles: they are for the ear, not the sim's pace. */
  private wallTime = 0;

  constructor(private readonly app: Application) {
    if (this.table) this.world.addChild(this.table.root);
    this.world.addChild(this.ground.root, this.decor.root, this.offers.root, this.effects.under, this.sprites.birth.under, this.sprites.root, this.ambient.low, this.offers.tags, this.sprites.birth.root, this.effects.root, this.ambient.high, this.debug.root);
    // a troop landing out of its birth light spends the same ring and sparks as any other impact
    this.sprites.birth.land = (x, y, team) => {
      this.effects.ring(x, y, 0.35, teamLight(team));
      this.effects.burst(x, y, COL.coin, 6);
      this.onLand?.(team);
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
  get fitAll(): boolean {
    return this.cam.fitAll;
  }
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
    this.ground.build(eng, this.cam);
    this.decor.build(eng, this.cam);
    this.table?.build(this.cam.tv);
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
   *  (game.ts) keeps the player looking where they were. Clearing `overview` and `zoomK` here left
   *  the drawn scale at the overview's - the glide in `Camera.update` only runs while `zoomK` is
   *  away from its goal, and this put both at 0 - so one lag spike stranded an online match zoomed
   *  out for good, with no panning. */
  reset(): void {
    this.income = null;
    this.lastSurge = 0;
    this.castleCue = false;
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
  view(x: number, y: number): Pt {
    return this.cam.view(x, y);
  }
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
  /** `n` coins fly from a view point to the gold pill. */
  coinFly(x: number, y: number, n: number): void {
    const p = this.cam.worldToScreen(x, y);
    this.overlays.coinFly(p.x, p.y, n);
  }
  /** The income of one tick, pooled by `onEvent` and spent in `draw`: the total, and the mine that
   *  paid most of it, which is where it is said from. 矿脉涌动 is called out when any mine was
   *  surging, at the steepest rate of them -- the outlet has to be visible to be used. */
  private income: { x: number; y: number; best: number; total: number; surge: number } | null = null;
  private flushIncome(): void {
    const k = this.income;
    if (!k) return;
    this.income = null;
    // No number: the castle pays every 3 s and the gold pill already counts it up as the coins land,
    // so a "+20" over the castle every 3 s was the busiest label on the board saying the least. A
    // surge is still called out, once, when it starts or changes rate: the outlet has to be seen.
    if (k.surge > 0 && k.surge !== this.lastSurge) this.floater(k.x, k.y - 0.9, `+${k.surge}%`, COL.surge, 2);
    this.lastSurge = k.surge;
    // one stream, its weight told by how many coins are in it rather than by how many mines paid
    this.coinFly(k.x, k.y, Math.max(1, Math.min(COIN_MAX, Math.round(k.total / COIN_PER))));
    emitFx('glint', k.x, k.y); // the mine that paid catches the light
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
    const c = this.castleCue;
    this.castleCue = false;
    return c;
  }

  /** Floats a word at a view point, wherever the float layout finds it room (or nowhere). */
  private floater(x: number, y: number, text: string, color: string, pri = 2): void {
    const at = this.placeLabel({ x, y, ...floatBox(text), pri, key: text });
    if (at !== null) this.effects.floater(x, y + at, text, color, pri);
  }
  /** Finds `nb` room among the labels up now: the shift to draw it at (view units), or null when it
   *  is merged into the same words already up or gives way. `step` 0 keeps it where it is; `self`:
   *  the target a damage number is for. */
  private placeLabel(nb: FloatBox, step?: number, self?: number): number | null {
    const live: LiveBox[] = [];
    this.effects.floatBoxes(live);
    this.overlays.floatBoxes(live, this.cam.scale, self);
    const r = placeFloat(nb, live, step);
    if (r.kind === 'merge') r.into.refresh();
    if (r.kind !== 'place') return null;
    for (const b of r.evict) b.evict();
    return r.dy;
  }

  /** Room for a damage number of `v` for target `id` at view point (x, y). It stays on its own tile
   *  (overlays.ts dmgLook), so it is never shifted up into the row above: it has its place or not. */
  private placeDmg(id: number, x: number, y: number, v: number): boolean {
    const look = dmgLook(0, this.cam.scale), h = look.px / this.cam.scale;
    return this.placeLabel({ x, y: y - look.lift, w: textW(String(Math.round(v)), h), h, pri: 1 }, 0, id) !== null;
  }

  /** Visual reaction to one sim event (sound and UI flow stay in the app). */
  onEvent(e: SimEvent): void {
    const mine = e.team === this.local;
    const p = e.x !== undefined && e.y !== undefined ? this.cam.view(e.x, e.y) : null;
    const fx = this.effects;
    switch (e.type) {
      case 'burst':
        if (p) {
          const col = BURST_COL[e.burst ?? 'guard'];
          if (col) fx.burst(p.x, p.y, col(e.team ?? TEAM_BLUE), e.n ?? 8);
        }
        break;
      // a splash lies on the ground and is centred where the sim measured its reach, the target's
      // feet (D140), so it is drawn there unlifted on both sides; the hit flash is at the shot's end,
      // aimDy over the target, which camera.lift keeps above the body on the red side too (D139)
      case 'ring': // a splash: the ring ends as wide as what it reached
        if (p) emitFx(e.kind === 'fire' ? 'splashFire' : 'splash', p.x, p.y, { scale: (e.r ?? 0) / FP / 0.5 });
        break;
      case 'hit':
        if (p) emitFx(HIT_FX[e.kind ?? ''] ?? 'hitSpark', p.x, p.y + this.cam.lift(PROJ.aimDy));
        break;
      case 'melee':
        if (p) emitFx(e.kind === 'bld' ? 'meleeBld' : 'melee', p.x, p.y);
        break;
      case 'unitDown':
        if (p) emitFx('fall', p.x, p.y);
        break;
      case 'dmg': {
        if (!p) break;
        const id = e.id ?? 0, amt = e.amount ?? 0, col = mine ? COL.hurt : '#ffffff';
        // it adds to its target's number up now, or to the one waiting for room; else it takes its
        // place, or waits for one (overlays.ts QueuedDmg) rather than going unseen
        const ov = this.overlays;
        if (ov.merging(id) || (!ov.queued(id) && this.placeDmg(id, p.x, p.y, amt))) ov.damageNumber(id, p.x, p.y, amt, col);
        else ov.enqueue(id, p.x, p.y, amt, col);
        if (mine && this.eng?.blds.find((b) => b.id === e.id)?.type === 'base') {
          if (this.castleEdge.hit(this.cam, p.x, p.y, this.wallTime)) this.castleCue = true;
        }
        break;
      }
      case 'income':
        // One event per mine, all on the same tick: a board with seven mines threw seven green
        // numbers and seven streams of coins at once, every one of them saying what the gold pill
        // was already saying, and the player had to add them up to learn the one thing that
        // mattered. They are pooled here and said once in `flushIncome`.
        if (mine && p) {
          const amt = e.amount ?? 0;
          const k = this.income;
          if (!k) this.income = { x: p.x, y: p.y, best: amt, total: amt, surge: e.surge ?? 0 };
          else {
            k.total += amt;
            k.surge = Math.max(k.surge, e.surge ?? 0);
            if (amt > k.best) {
              k.best = amt;
              k.x = p.x;
              k.y = p.y;
            }
          }
        }
        break;
      case 'mapEvent':
        if (!p) break;
        // what was under the card, now that the sim has said (offers.ts: the flip itself looks the same for all)
        if (e.kind === 'chest' || e.kind === 'hoard') emitFx('treasure', p.x, p.y, { scale: e.kind === 'hoard' ? 1.2 : 1 });
        else if (e.kind === 'camp' || e.kind === 'warband') emitFx('camp', p.x, p.y, { team: e.team });
        if (!mine) this.floater(p.x, p.y - 0.6, T('ev_taken'), COL.hurt);
        else if (e.gold) {
          this.floater(p.x, p.y - 0.6, T('ev_gold', { g: e.gold }), COL.coin);
          this.coinFly(p.x, p.y, e.gold >= 100 ? 9 : 5);
        }
        break;
      case 'quest':
        if (mine && p) this.coinFly(p.x, p.y, 6);
        break;
      case 'mysteryNothing':
        if (p) emitFx('nothing', p.x, p.y);
        if (mine && p) this.floater(p.x, p.y - 0.6, T('nothing'), '#e5e7eb');
        break;
      case 'mysteryWin':
        if (p) emitFx('mysteryWin', p.x, p.y);
        if (p && e.kind === 'barracks') emitFx('built', p.x, p.y, { team: e.team }); // and a barracks stood up
        break;
      case 'built':
      case 'barracks':
        if (p) emitFx('built', p.x, p.y, { team: e.team });
        break;
      case 'bldDown':
        if (p) {
          const s = this.cam.worldToScreen(p.x, p.y);
          this.juice.shake = kickShake(this.juice.shake, mine ? 0.75 : 0.55, this.cam, s.x, s.y);
        }
        if (p) emitFx('collapse', p.x, p.y, { scale: e.kind === 'base' ? 1.5 : 1 });
        break;
      case 'guardDown':
        if (p) emitFx('fall', p.x, p.y, { scale: 1.4 });
        if (p) this.floater(p.x, p.y - 0.8, T(mine ? 'guardDown' : 'guardBeaten'), mine ? COL.hurt : COL.coin, 3);
        break;
      case 'guardBack':
        if (mine && p) this.floater(p.x, p.y - 0.8, T('guardBack'), '#bbf7d0');
        break;
    }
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
    const vis: Vis = { x0: -ex / s - 1.3, x1: (cam.W - ex) / s + 1.3, y0: -ey / s - 1.0, y1: (cam.H - ey) / s + 1.9 };
    setDigitDensity(this.app.renderer.resolution);
    const f: Frame = { eng, alpha, dt, time: this.time, ui, cam, vis, local: this.local };
    this.flushIncome();
    this.overlays.flushQueue(dt, (id, q) => this.placeDmg(id, q.x, q.y, q.v));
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
