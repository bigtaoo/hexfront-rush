// The two castle guards: the one body on the field that is not a troop and not a building. It
// walks, turns, strikes and falls like a troop, but it belongs to a castle rather than to a
// card, so it keeps its own view here instead of going through UnitView.

import { Container, Graphics, type Sprite } from 'pixi.js';
import { GUARD, TEAM_BLUE } from '../sim/rules';
import type { Guard } from '../sim/types';
import { artH, artSprite, atlas, PPU, setCast } from './art';
import { Marks, shadowCtx } from './bodies';
import { easeOutQuad } from './ease';
import { type Frame } from './frame';
import { FlashGate } from './flashGate';
import { showFlash } from './hitFlash';
import { type Live, liveGraphics, Pen } from './pen';
import { CAST, LOOK_B } from './lookB';
import {
  awayNext, BACK_FRAMES, backSign, DEATH_S, fallTag, idleTag, lungeK, LUNGE_S, STRIKE_S, STRIKE_T, TURN_MIN, TURN_RATE, turnTag,
  screenVy, turnedFace, walkPhase, WALK_FRAMES,
  ftag,
} from './gait';

/** The castle guard's foot, below its position. */
const GUARD_FOOT = 0.36;
/** The guard's picture scale over the art's own size. It is a FIGURE, so when the figures came
 *  down (lookB LOOKB_UNIT_K 1.3 -> 1.05, D128) it had to come down with them, or the cast's own
 *  ladder would have broken the other way: the guard was already drawn taller than the castle it
 *  guards (58.8 logical px against 55.5), and leaving it where it was while every soldier shrank
 *  a fifth would have made that the loudest thing on the plot.
 *
 *  1.05 / 1.3 = 0.81, so the guard keeps EXACTLY the size it had relative to a troop (1.12x a
 *  militia, before and after) and only the figures-against-buildings ratio moves, which is the
 *  one that was wrong. Drawn: 47.6 logical px, 0.82 of a cell's width, under the castle's 0.95
 *  and over a militia's 0.73. See DECISIONS.md D128. */
const GUARD_K = LOOK_B ? 0.81 : 1;
/** The guard's gilt plinth (bodies.ts giltBase), a size up from a militia's team puck (rx 0.30): wide enough that its gold ring shows round the boots. */
const BASE_RX = 0.43;
const baseCtx = (team: number) => Pen.shared(`gbase|${team}`, (p) => new Marks(p).giltBase(team, BASE_RX));
/** Its hp bar's width: a troop's is 0.54 for a militia (unitView.ts), so this one is longer. */
const BAR_W = 0.9;

export class GuardView {
  readonly root = new Container();
  private shadow = new Graphics(shadowCtx(0.4 * GUARD_K));
  private body: Sprite;
  private flash: Sprite;
  /** Keeps the flash from strobing under steady fire (flashGate.ts). */
  private gate = new FlashGate();
  private hp: Live = liveGraphics();
  private team = -1;
  private h = 1;
  /** The hp bar's last reading: hp quantised to 1/1000, and whose guard it is. */
  private hpQ = -1;
  private hpOwn = false;

  constructor() {
    this.body = artSprite(atlas.guardTex(0), GUARD_FOOT);
    this.flash = artSprite(atlas.guardTex(0), GUARD_FOOT);
    this.flash.blendMode = 'add';
    this.shadow.position.set(0, GUARD_FOOT);
    this.root.addChild(this.shadow, this.body, this.flash, this.hp.g);
    if (LOOK_B) {
      this.cast = atlas.castSprite(atlas.guardTex(0), GUARD_FOOT);
      this.root.addChildAt(this.cast, 0);
    }
  }
  private cast: Sprite | null = null;
  /** The way it is turned right now, easing toward `face`, and the last frame time seen: it pivots
   *  on its base to turn round, as the troops do (unitView.ts TURN_RATE). */
  private faceCur = 0;
  private lastT = -1;
  /** The frame the guard is drawn as right now (a turn view, a strike or a walk frame), so the
   *  texture is only swapped on a change. */
  private kTag = ' ';
  /** Whether the atlas carries the guard's rendered cycles: it then walks, strikes and topples on
   *  drawn frames, as the troops do, instead of rocking a single picture about its feet. */
  private anim = false;
  /** Whether that atlas carries the six-frame strike, and so the brace between shots (art.ts). */
  private six = false;
  /** Whether it carries a back to walk away from us on, and whether it is walking away right now:
   *  the troops' hysteresis (gait.ts awayNext), read up the SCREEN (screenVy), not up the board. */
  private backs = false;
  private awayCur = false;
  /** The cooldown last seen: the guard shoots a bolt, which the sim shows only as the cooldown
   *  rising on the tick it looses (unitView.ts), and when the shot playing now started. */
  private prevCd = -1;
  private lungeAt = -1;
  /** When it went down, in frame time, -1 while it stands: a guard falls and comes back. */
  private deadAt = -1;
  /** The way it faces on a board lying down (gait.ts turnedFace), 0 until it has been drawn so. */
  private lying = 0;
  update(f: Frame, tm: number): void {
    const g = f.eng.guards[tm]!;
    if (g.team !== this.team) {
      this.team = g.team;
      this.kTag = ' ';
      this.anim = atlas.guardAnim(g.team);
      this.six = atlas.guardSix(g.team);
      this.backs = atlas.guardBack(g.team);
      this.awayCur = false;
      const t = atlas.guardTex(g.team);
      this.body.texture = t;
      this.flash.texture = t;
      if (this.cast) this.cast.texture = t;
      if (LOOK_B) this.shadow.context = baseCtx(g.team);
      this.h = artH(t) * GUARD_K;
    }
    const ph = g.moving ? walkPhase(f.time + g.id, g.aim ? GUARD.chaseSpeed : GUARD.speed) : -1;
    const step = ph < 0 ? 0 : Math.sin(ph * 2 * Math.PI);
    // no hop here either once the frames are drawn (unitView.ts): theirs runs twice a step and
    // in the opposite phase to this one, and the two beating against each other is the shake
    const bob = this.anim ? 0 : Math.abs(step) * 0.06;
    const face = f.cam.turned ? this.lyingFace(f, g) : g.face || 1;
    // written out, like the troops' (unitView.ts): no array per frame. The guard keeps its shape
    // too (unitView.ts): it hops and tips, it never squashes.
    const gap = this.lastT < 0 ? 9 : Math.max(0, f.time - this.lastT);
    const dt = this.lastT < 0 ? 1 : Math.min(0.05, gap);
    this.lastT = f.time;
    this.deadAt = -1;
    // its shot is the cooldown's rising edge; `gap` drops the stale reading of a guard that has
    // just come back into view (or back from the dead)
    const shot = this.prevCd >= 0 && g.cd > this.prevCd && gap <= 0.25;
    this.prevCd = g.cd;
    if (shot && this.anim && this.lungeAt < 0) this.lungeAt = f.time;
    if (this.faceCur !== face) {
      const d = face - this.faceCur, st = TURN_RATE * dt;
      this.faceCur = Math.abs(d) <= st ? face : this.faceCur + (d > 0 ? st : -st);
    }
    // Walking up the screen it shows its back, as a troop does (unitView.ts): it used to march
    // up it face first, which reads as walking backwards. A shot turns it to the front for good,
    // the crossbow being drawn from the front only, and it turns away again once it walks off.
    if (shot || this.lungeAt >= 0) this.awayCur = false;
    else this.awayCur = awayNext(this.awayCur, g.moving ? screenVy(g.x - g.px, g.y - g.py, f.cam.flip, f.cam.turned) : 0);
    const away = this.anim && this.backs && this.awayCur;
    // it turns through the drawn views the atlas carries, like a troop (unitView.ts turnTag):
    // at full width throughout, rather than squashing to a sliver and back. Those are drawn from
    // the front, so a guard with its back to us does not use them.
    const turn = away ? '' : turnTag(this.faceCur);
    this.show(this.anim ? this.frameTag(f.time, turn, ph, tm, g.cd, away) : turn);
    // the back frames walk up and to the left, so theirs is the other sign (gait.ts backSign)
    const fx = away
      ? backSign(this.faceCur)
      : turn
      ? this.faceCur < 0
        ? -1
        : 1
      : Math.abs(this.faceCur) < TURN_MIN
        ? face > 0
          ? TURN_MIN
          : -TURN_MIN
        : this.faceCur;
    const kx = (fx * GUARD_K) / PPU, ky = GUARD_K / PPU, by = GUARD_FOOT - bob;
    // rocks from foot to foot like the troops (unitView.ts), and sways while it stands. With the
    // walk frames in the atlas the legs do the walking: the rock would be a picture swaying on top
    // of a figure that is already striding, which is the tell it was there to hide.
    const st = this.anim ? 0 : step;
    let rot = Math.sin(f.time * 0.9 + tm) * 0.014 + st * 0.13 + face * 0.045 * Math.abs(st);
    let bx = 0;
    if (this.lungeAt >= 0) {           // the bolt's kick: back on its heels, as a shooter's is
      const span = this.six ? STRIKE_S : LUNGE_S;
      const el = f.time - this.lungeAt;
      if (el >= span) this.lungeAt = -1;
      else {
        const lk = lungeK(el / span);
        bx -= face * 0.05 * lk;
        rot -= face * 0.1 * lk;
      }
    }
    this.body.position.set(bx, by);
    this.body.scale.set(kx, ky);
    this.body.rotation = rot;
    this.flash.position.set(bx, by);
    this.flash.scale.set(kx, ky);
    this.flash.rotation = rot;
    if (this.cast) setCast(this.cast, kx, ky);
    showFlash(this.flash, this.gate.at(f.eng.tick, g.hitT, f.alpha), 0.85);
    const top = GUARD_FOOT - bob - this.h;
    const own = g.team === f.local;
    const hq = Math.round((1000 * g.hp) / g.maxhp);
    if (hq !== this.hpQ || own !== this.hpOwn) {
      this.hpQ = hq;
      this.hpOwn = own;
      new Marks(this.hp.p.clear()).giltBar(0, 0, BAR_W, Math.max(0, g.hp / g.maxhp), own);
    }
    this.hp.g.position.set(0, top - 0.08);
    this.hp.g.visible = true;
    this.body.alpha = 1;
    this.shadow.alpha = 1;
    if (this.cast) this.cast.alpha = CAST.alpha;
    // no name over it: at a phone's zoom it was a 7 px smudge, and the figure says what it is
  }

  /** Draw the guard as `tag`, swapping textures only on a change: a swap breaks the draw batch. */
  private show(tag: string): void {
    if (tag === this.kTag) return;
    this.kTag = tag;
    const t = atlas.guardTex(this.team, tag);
    this.body.texture = t;
    this.flash.texture = t;
    if (this.cast) this.cast.texture = t;
  }

  /** Which rendered frame it shows, as a troop's (unitView.ts frameTag): the turn first, then the
   *  shot it is playing, then the walk cycle, else '' for the still. */
  private frameTag(time: number, turn: string, ph: number, tm: number, cd: number, away: boolean): string {
    if (turn) return turn;
    if (this.lungeAt >= 0) {
      const el = time - this.lungeAt;
      if (this.six) {
        for (let n = 0; n < STRIKE_T.length; n++) if (el < STRIKE_T[n]) return ftag('a', n + 1);
      } else {
        const k = el / LUNGE_S;
        if (k < 1) return ftag('a', Math.min(3, Math.floor(k * 4)));
      }
    }
    if (ph < 0) {
      if (away) return '_b0';
      // reloading, so braced over the bow rather than breathing on its post: the troops' guard
      // pose, for the same reason (unitView.ts frameTag). `_a5` has the crossbow re-spanned with
      // a fresh bolt on it (pose.py ACT), which is what it stands holding until it shoots again.
      if (this.six && cd > 0) return '_a0';
      // standing its post: the same breath the troops take (unitView.ts idleTag), the two guards
      // offset from each other so the pair does not shift its weight on the same beat
      return idleTag(time + tm * 1.1);
    }
    if (away) return ftag('u', Math.min(BACK_FRAMES - 1, Math.floor(ph * BACK_FRAMES)));
    return ftag('w', Math.min(WALK_FRAMES - 1, Math.floor(ph * WALK_FRAMES)));
  }

  /** Its facing on a board lying down (D186), as a troop's (sprites.ts lyingFace): to what it is
   *  shooting at when in range, else the way it walks on the screen, else as it was. */
  private lyingFace(f: Frame, g: Guard): number {
    const cam = f.cam;
    const prev = this.lying || (cam.stepX(0, g.team === TEAM_BLUE ? -1 : 1) > 0 ? 1 : -1);
    const tg = g.aim ? f.eng.live(g.aim) : null;
    let dx = 0, dy = 0;
    if (tg && Math.hypot(tg.x - g.x, tg.y - g.y) <= GUARD.range) {
      dx = tg.x - g.x;
      dy = tg.y - g.y;
    } else if (g.moving) {
      dx = g.x - g.px;
      dy = g.y - g.py;
    }
    return (this.lying = turnedFace(prev, cam.stepX(dx, dy), cam.stepY(dx, dy)));
  }

  /** The guard has been felled: it topples where it stood and fades out, and is hidden once it
   *  has (false). It comes back on its own (sim/guard.ts respT), and `update` undoes all of this.
   *  It used to blink out of existence on the frame it died, the one piece on the board that did. */
  down(time: number): boolean {
    if (this.deadAt < 0) {
      this.deadAt = time;
      this.lungeAt = -1;
      this.prevCd = -1;
    }
    const k = (time - this.deadAt) / DEATH_S;
    if (k >= 1) return false;
    const fade = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
    const face = this.faceCur < 0 ? -1 : 1;
    this.flash.visible = false;
    this.hp.g.visible = false;
    if (this.anim) {
      this.show(fallTag(k));
      this.body.rotation = 0;
    } else {
      this.body.rotation = -face * 1.35 * easeOutQuad(k);
    }
    this.body.position.set(0, GUARD_FOOT);
    this.body.scale.set((face * GUARD_K) / PPU, GUARD_K / PPU);
    this.body.alpha = fade;
    this.shadow.alpha = fade;
    if (this.cast) this.cast.alpha = CAST.alpha * fade * (1 - k);
    return true;
  }
}
