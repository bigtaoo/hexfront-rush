// One troop on screen: its ground shadow, the drawn body (art.ts, mirrored to face its way), a
// white additive copy of the body for the hit flash, the rarity rings of rare, epic and legendary troops
// and the hp bar. The pictures are still, so the life is in the transform, moved like a painted
// wooden piece on a board (art/STYLE.md, "Motion"): it hops and rocks from foot to foot while
// walking, breathes while standing, drops onto the board and settles when trained, lunges into a
// melee blow or rocks back from a shot, squashes when hit and tips over backwards when it dies; the
// drake hovers above its shadow. Used by the field (SpriteLayer) and by the "new troop" card popup.

import { Bounds, Container, Graphics, Texture, type Sprite } from 'pixi.js';
import { type UnitKey } from '../sim/rules';
import { artH, artSprite, atlas, PPU, setCast } from './art';
import { barAlpha } from './barFade';
import { BIRTH } from './birth';
import { Marks, shadowCtx } from './bodies';
import { easeOutQuad } from './ease';
import { FlashGate } from './flashGate';
import { showFlash } from './hitFlash';
import { motion } from './motion';
import { CAST, LOOK_B, LOOKB_UNIT_K } from './lookB';
import { liveGraphics, Pen } from './pen';
import { SquadTag } from './squadTag';
import {
  awayNext, BACK_FRAMES, backSign, fallTag, idleTag, lungeK, LUNGE_S, STRIKE_S, STRIKE_T, TURN_MIN,
  TURN_RATE, turnTag, WALK_FRAMES,
  ftag,
} from './gait';

/** The rarity rings round a troop's base: thin ovals lying on the ground, a hair wider than the
 *  base. bdfea50 rewrote the ring as `circle(0, 0, 1, _, color, s)` -- a radius of a whole tile and
 *  a stroke as wide as the troop -- and every epic and legendary piece stood in a fat purple or gold
 *  crescent (D142). The tier is told by shape as well as colour (D211): a rare troop has one ring,
 *  an epic two, a legendary two and four studs on the outer one; a common none. Every line has a
 *  dark ink line under it so it reads on the team's own base disc and on any ground. */
export const RING_RX = 1.05, RING_RY = 0.4, RING_W = 0.05;
/** The second ring's size, in RING_RX/RING_RY. */
export const RING2_K = 1.22;
const RING_INK = '#1a1410';
/** How many rings a troop of this rarity has (0 common .. 2). */
export const ringCount = (rarity: number): number => (rarity >= 2 ? 2 : rarity >= 1 ? 1 : 0);
/** A legendary troop's outer ring carries studs. */
export const ringStuds = (rarity: number): boolean => rarity >= 3;
const ringCtx = (rarity: number, s: number) =>
  Pen.shared(`rring|${rarity}|${s.toFixed(3)}`, (p: Pen) => {
    const color = RARITY_COLOR[rarity] ?? '#ffffff', n = ringCount(rarity);
    for (let i = 0; i < n; i++) {
      const k = i === 0 ? 1 : RING2_K;
      p.ellipse(0, 0, s * RING_RX * k, s * RING_RY * k, null, RING_INK, RING_W + 0.045);
      p.ellipse(0, 0, s * RING_RX * k, s * RING_RY * k, null, color, RING_W);
    }
    if (!ringStuds(rarity)) return;
    const rx = s * RING_RX * RING2_K, ry = s * RING_RY * RING2_K, d = 0.075;
    for (let i = 0; i < 4; i++) {
      const x = i === 0 ? -rx : i === 1 ? rx : 0, y = i === 2 ? -ry : i === 3 ? ry : 0;
      p.poly([x, y - d, x + d, y, x, y + d, x - d, y], color, RING_INK, 0.03);
    }
  });

/** The ground point under a troop of size s, below its centre. */
export const unitFoot = (s: number): number => s * 0.85;
/** How high the drake flies over its shadow. */
const DRAKE_LIFT = 0.22;
import { RARITY_COLOR, teamCol, teamDark } from './viewConst';

/** lookB: the troop stands on a team-coloured base, a flat disc with a darker rim and a thin top
 *  highlight, so its side reads on any ground (also on its own team's land). */
const baseCtx = (team: number, rx: number) =>
  Pen.shared(`ubase|${team}|${rx.toFixed(3)}`, (p) => {
    p.ellipse(0, 0.105, rx * 1.12, rx * 0.48, 'rgba(30,22,14,0.22)');
    p.ellipse(0, 0.055, rx * 1.02, rx * 0.44, 'rgba(26,18,10,0.4)');
    // the puck's side, then its top: a turned disc of painted wood, not a decal
    p.ellipse(0, 0.05, rx, rx * 0.42, teamDark(team));
    p.ellipse(0, 0, rx, rx * 0.42, teamCol(team), teamDark(team), 0.05);
    p.ellipse(0, -0.012, rx * 0.72, rx * 0.26, null, 'rgba(255,255,255,0.35)', 0.035);
  });

/** What a troop looks like this frame, in view units (positions are relative to its centre). */
export interface UnitLook {
  type: UnitKey;
  team: number;
  /** Size (radius) in view units. */
  s: number;
  face: number;
  lunge: boolean;
  /** 0..0.06 hop height while walking, 0 standing. */
  bob: number;
  /** -1..1 the walk's foot phase (which foot it rocks onto), 0 standing. */
  step?: number;
  /** 0..1 where it is in the walk cycle, -1 standing (sprites.ts walkPhase). */
  phase?: number;
  /** The up-screen share of this frame's movement: -1 straight away from the camera, +1 straight
   *  towards it, 0 standing or walking sideways. Which drawn set the piece uses is read off this,
   *  not off `face`, which is a left/right sign and says nothing about depth. */
  vy?: number;
  /** Seconds since it was trained (the drop-in plays in the first SPAWN_S). */
  age?: number;
  /** A shooter: rocks back from its attack instead of lunging in. */
  ranged?: boolean;
  /** Ticks left on its attack cooldown. Only a melee blow sets `lunge`; a shot is read off a
   *  rise in this, which happens on the one tick the shooter looses. */
  cd?: number;
  /** 0..1 white flash after a hit. */
  flash: number;
  /** 0..1 health; the bar shows below 1. */
  hp: number;
  /** Seconds since it was last hit; its bar fades out a while after (barFade.ts, D313). Left out,
   *  the bar stays up. */
  hit?: number;
  own: boolean;
  id: number;
  rarity: number;
  time: number;
}

/** A filled circle of radius 1, scaled to size. */
/** Picture scale over the art's own size (lookB draws troops bigger). */
const PIC_K = LOOK_B ? LOOKB_UNIT_K : 1;
/** The piece used to drop in over its own landing spot, which said nothing about where it came
 *  from. The fall is now the arc birth.ts flies from the barracks; what is left here is the last
 *  beat of it, the piece setting into the board. `age` arrives already counted from the landing. */
export class UnitView {
  readonly root = new Container();
  private shadow = new Graphics();
  private ring = new Graphics();
  private body: Sprite;
  /** lookB: the shadow the troop throws (null in the shipped look). */
  private cast: Sprite | null = null;
  private flash: Sprite;
  /** Keeps the flash from strobing under steady fire (flashGate.ts); sprites.ts reads it. */
  readonly gate = new FlashGate();
  private hp: { g: Graphics; p: Pen } = liveGraphics();
  /** What the textures and the shadow/ring contexts were last built for. Compared field by field:
   *  the joined string this used to be was an allocation per troop per frame. */
  private kType = '';
  private kTeam = -1;
  private kS = -1;
  private kRar = -1;
  /** The hp bar's last reading: hp quantised to 1/1000, -1 while it is full. */
  private hpQ = -1;
  private hpOwn = false;
  private hpS = -1;
  /** The animation frame shown (`_w3`, `_a1`, or '' for the still), and whether this troop has any. */
  private kTag = '';
  private anim = false;
  /** Whether the atlas carries this troop's two turn views as well as its cycles. */
  private turns = false;
  /** Whether it carries the three frames it topples through when killed. */
  private falls = false;
  /** Whether it carries the two frames it breathes through while it stands. */
  private idles = false;
  /** Whether this troop's atlas carries the six-frame strike, and so the guard pose with it. */
  private guards = false;
  /** Whether it carries the still and walk seen from behind, and whether it is turned away now. */
  private backs = false;
  private awayCur = false;
  /** The still this troop falls back to (the strike and walk frames are read off the atlas). */
  private still = Texture.EMPTY;
  /** Picture height, view units. */
  private h = 1;
  seen = 0;
  /** How much of it is drawn in its squad (squads.ts, D215): 1 on its own, 0 drawn by its leader. */
  merge = 1;
  /** The count it carries while it leads a squad; made the first time it does. */
  private tag: SquadTag | null = null;
  /** The top of its picture as last drawn, view units from its foot point. */
  private top = -1;
  /** When it fell (frame time, s); null while it lives. */
  deadT: number | null = null;
  /** The way it faced last (a fallen troop tips over away from it). */
  face = 1;
  /** The way it faces on a board lying down (gait.ts turnedFace), 0 until it has been drawn so. */
  lying = 0;
  /** Frame time the blow in progress began (`-1` once none is). */
  private lungeAt = -1;
  /** The way it is turned right now, -1..1, easing toward `face`; and the last frame time seen. */
  private faceCur = 0;
  private lastT = -1;
  /** The attack cooldown last seen, to catch the tick it is reloaded on (`-1` before the first). */
  private prevCd = -1;

  constructor() {
    this.body = artSprite(atlas.unitTex('militia', 0));
    this.flash = artSprite(atlas.unitTex('militia', 0));
    this.flash.blendMode = 'add';
    this.root.addChild(this.shadow, this.ring, this.body, this.flash, this.hp.g);
    if (LOOK_B) {
      this.cast = atlas.castSprite(atlas.unitTex('militia', 0));
      this.root.addChildAt(this.cast, 0);
    }
  }

  /** The box of what the troop draws, in root's space, to fit it into a frame (the card pop). The
   *  sprites count by their opaque pixels: a troop's canvas is padded so its feet sit in the middle
   *  (D170), and root.getLocalBounds() measures that empty padding too, which shrank the guard in
   *  the card pop by a fifth and set it off centre. */
  drawnBounds(): Bounds {
    const out = new Bounds();
    for (const c of this.root.children) {
      if (!c.visible) continue;
      const v = c === this.body || c === this.flash || c === this.cast ? (c as Sprite).visualBounds : c.getLocalBounds();
      if (v.maxX <= v.minX || v.maxY <= v.minY) continue;
      c.updateLocalTransform();
      out.addFrame(v.minX, v.minY, v.maxX, v.maxY, c.localTransform);
    }
    return out;
  }

  update(u: UnitLook): void {
    const s = u.s, face = u.face, foot = unitFoot(s);
    this.face = face;
    if (u.type !== this.kType || u.team !== this.kTeam || s !== this.kS || u.rarity !== this.kRar) {
      this.kType = u.type;
      this.kTeam = u.team;
      this.kS = s;
      this.kRar = u.rarity;
      const t = atlas.unitTex(u.type, u.team);
      this.still = t;
      this.kTag = '';
      this.anim = atlas.unitAnim(u.type, u.team);
      this.turns = this.anim && atlas.unitTurn(u.type, u.team);
      this.falls = this.anim && atlas.unitFall(u.type, u.team);
      this.idles = this.anim && atlas.unitIdle(u.type, u.team);
      this.guards = this.anim && atlas.unitGuard(u.type, u.team);
      this.backs = this.anim && atlas.unitBack(u.type, u.team);
      this.body.texture = t;
      this.flash.texture = t;
      if (this.cast) this.cast.texture = t;
      this.h = artH(t) * PIC_K;
      this.shadow.context = LOOK_B ? baseCtx(u.team, Math.max(s * 0.95 * PIC_K, 0.3)) : shadowCtx(Math.max(s * 0.9, 0.22));
      this.shadow.position.set(0, foot);
      this.ring.visible = ringCount(u.rarity) > 0;
      if (this.ring.visible) this.ring.context = ringCtx(u.rarity, s);
      this.ring.position.set(0, foot);
    }
    // it pivots on its base to turn round rather than mirroring between frames
    const gap = this.lastT < 0 ? 9 : Math.max(0, u.time - this.lastT);
    const dt = this.lastT < 0 ? 1 : Math.min(0.05, gap);
    this.lastT = u.time;
    // The sim stamps `lungeT` only when a blow lands in melee, so a shooter never played its
    // strike frames - nor the rock back below, which was written for it. The shot is read off
    // the cooldown instead, which only ever rises on the tick the shooter looses. `gap` drops
    // the first frame after it comes back into view, where the cooldown last seen is stale.
    const cd = u.cd ?? 0;
    const shot = !!u.ranged && this.prevCd >= 0 && cd > this.prevCd && gap <= 0.25;
    this.prevCd = cd;
    if (this.faceCur !== face) {
      const d = face - this.faceCur, st = TURN_RATE * dt;
      this.faceCur = Math.abs(d) <= st ? face : this.faceCur + (d > 0 ? st : -st);
    }
    // Which way it is walking in depth (AWAY_ON/OFF above). A blow turns it round for good:
    // the strike is drawn from the front only, so a piece that kept its back to us would flip to
    // the front and away again on every swing. It turns once, on the first blow of the fight,
    // and what it turns to face is the enemy it has walked up to.
    if (u.lunge || shot || this.lungeAt >= 0) this.awayCur = false;
    else this.awayCur = awayNext(this.awayCur, u.vy ?? 0);
    const away = this.backs && this.awayCur;
    // the turn views are drawn from the front, so a piece already facing away does not use them
    const turn = this.turns && !away ? turnTag(this.faceCur) : '';
    // A carved piece keeps its shape: everything below is a move or a tip about the foot it stands
    // on, never a change of size. The squash and stretch this used to ride on (and the matching
    // `2 - sy` width) is what made a solid, fully drawn picture read as a sheet of paper being
    // crumpled: the whole figure, head included, widened exactly as much as it shortened.
    // A still breath is a sway of under a degree, not a pulse.
    // the hop goes the same way as the rock above: the walk frames already carry a bounce of
    // their own (pose.py walk_rock, 0.011-0.018 of a tile, highest where the legs pass), and
    // this one is 0.06 and in ANTIPHASE with it - it lifts the piece on the frames whose legs
    // are spread and drops it on the frames that are already at the top. Two bounces a step,
    // against each other, is the shake. The frames keep theirs; the view stops adding one.
    let lift = this.anim ? 0 : u.bob,
      rot = Math.sin(u.time * 0.9 + u.id * 1.7) * 0.014,
      bx = 0,
      alpha = 1;
    if (u.type === 'drake') {
      lift = DRAKE_LIFT + Math.sin(u.time * 5 + u.id) * 0.05;
      rot = Math.sin(u.time * 2.3 + u.id) * 0.05;
    } else {
      // it has no knees: it rocks onto the foot it lands on and leans the way it is going. Both
      // terms are added to the sway rather than replacing it, and both vanish with the stride, so
      // nothing jumps on the frame a foot lands (bob is 0 there and a branch would snap the lean).
      // with rendered frames the legs do the walking: the rock would be the picture swaying on
      // top of a figure that is already striding, which is the tell this replaces.
      const st = this.anim ? 0 : (u.step ?? 0);
      rot += st * 0.13 + face * 0.045 * Math.abs(st);
    }
    if ((u.lunge || shot) && this.lungeAt < 0) this.lungeAt = u.time;
    if (this.lungeAt >= 0) {
      // The body's shove used to end with the sim's lunge flag, at 0.167s. The drawn blow now
      // runs to 0.33s so that it has a follow-through, and a piece whose body snapped back to
      // upright two frames before its arm did read as the arm being broken off it.
      const span = this.guards ? STRIKE_S : LUNGE_S;
      const el = u.time - this.lungeAt;
      if (el >= span && !u.lunge) this.lungeAt = -1;
      else {
        const lk = lungeK(Math.min(1, Math.max(0, el / span)));
        // the shot's kick is back on its heels; the melee blow goes in
        bx += (u.ranged ? -face * 0.05 : face * 0.12) * lk;
        rot += (u.ranged ? -face * 0.1 : face * 0.16) * lk;
      }
    }
    // a blow knocks it back on its foot; the white flash carries the hit, the shape does not
    if (u.flash > 0 && !motion.reduce()) {
      bx -= face * 0.07 * u.flash;
      rot -= face * 0.13 * u.flash;
    }
    if (this.anim) {
      const tag = this.frameTag(u, turn, away);
      if (tag !== this.kTag) {        // only on a change: a texture swap breaks the draw batch
        this.kTag = tag;
        const t = atlas.unitTex(u.type, u.team, tag);
        this.body.texture = t;
        this.flash.texture = t;
        if (this.cast) this.cast.texture = t;
      }
    }
    const age = u.age ?? BIRTH.settle;
    if (age < BIRTH.settle) {
      // it sets into the board and rocks itself still, out of the light that carried it
      const k = Math.max(0, age) / BIRTH.settle;
      const w = Math.sin(Math.PI * k);
      lift -= 0.045 * w;
      rot += face * 0.2 * w;
      alpha = Math.min(1, k * 3);
    }
    // Written out rather than looped over [this.body, this.flash]: that array was an allocation
    // per troop per frame, on the view's hottest line.
    // with turn frames the rotation is drawn, so the piece keeps its full width the whole way
    // round and only its sign flips, on the symmetrical head-on frame where nothing shows it.
    // The back frames walk up and to the left, so theirs is the other sign (gait.ts backSign).
    const fx = away
      ? backSign(this.faceCur)
      : this.turns
      ? (this.faceCur < 0 ? -1 : 1)
      : Math.abs(this.faceCur) < TURN_MIN
        ? face > 0
          ? TURN_MIN
          : -TURN_MIN
        : this.faceCur;
    const kx = (fx * PIC_K) / PPU, ky = PIC_K / PPU, by = foot - lift;
    this.body.position.set(bx, by);
    this.body.scale.set(kx, ky);
    this.body.rotation = rot;
    this.flash.position.set(bx, by);
    this.flash.scale.set(kx, ky);
    this.flash.rotation = rot;
    this.body.alpha = alpha;
    this.shadow.alpha = alpha;
    if (this.cast) {
      // on the ground under the feet, even under a hovering drake. It draws in as the piece comes
      // off the board and leans with it: a shadow that never reacted to the hop was half of why
      // nothing looked like it had left the ground.
      const cs = 1 / (1 + lift * 0.9);
      this.cast.position.set(bx * 0.6, foot);
      setCast(this.cast, kx * cs, ky * cs);
      this.cast.alpha = CAST.alpha * alpha * cs;
    }
    showFlash(this.flash, u.flash, 0.85);
    // the bar rides over the picture's top (drawn at 0, moved, so a hovering drake does not redraw it)
    this.top = foot - lift - this.h;
    this.hp.g.position.set(0, this.top - 0.1);
    // a bar faded out is emptied, not just made clear: a small Graphics at alpha 0 is still batched
    const ba = barAlpha(u.hp, u.hit ?? 0);
    const hq = ba > 0 ? Math.round(u.hp * 1000) : -1;
    if (hq !== this.hpQ || u.own !== this.hpOwn || s !== this.hpS) {
      this.hpQ = hq;
      this.hpOwn = u.own;
      this.hpS = s;
      const p = this.hp.p.clear();
      if (hq >= 0) new Marks(p).hpBar(0, 0, Math.max(0.5, s * 1.8), Math.max(0, u.hp), u.own);
    }
    this.hp.g.alpha = ba;
  }

  /** Which rendered frame this troop shows: the strike while a blow is in progress, else the walk
   *  cycle, else '' for the still it stands in. */
  /** The turn comes first: it lasts under a fifth of a second, and a piece drawn at its full
   *  width in a profile it has turned out of is the pop this frame exists to remove. */
  private frameTag(u: UnitLook, turn: string, away: boolean): string {
    if (turn) return turn;
    // The blow and the topple are drawn from the front only: a strike is eight more frames per
    // troop per team in an atlas already at its 4096 px limit, and it reads as the piece swinging
    // round to meet what it is hitting rather than as a cut.
    if (this.lungeAt >= 0) {
      const el = u.time - this.lungeAt;
      if (this.guards) {
        for (let n = 0; n < STRIKE_T.length; n++) if (el < STRIKE_T[n]) return ftag('a', n + 1);
      } else {
        const k = el / LUNGE_S;
        if (k < 1) return ftag('a', Math.min(3, Math.floor(k * 4)));
      }
    }
    const ph = u.phase ?? -1;
    if (ph < 0) {
      if (away) return '_b0';
      // THE GUARD, and the reason the strike grew a sixth frame. A blow takes a third of a
      // second and the cooldown behind it is 0.9 to 1.6, so a troop in a fight spends four
      // fifths of that fight NOT swinging - and what it played for those four fifths was the
      // standing breath, the same two frames a troop waiting at the barracks plays. Two
      // soldiers hacking at each other were two men idling at each other. `cd` is the ticks
      // left on the attack cooldown, so it is above zero exactly when this piece has swung
      // recently and is about to swing again, and for those it holds the brace instead.
      //
      // It relaxes on its own: when whatever it was fighting dies, the cooldown runs out with
      // nothing to restart it and the piece settles back into the breath a second later.
      if (this.guards && (u.cd ?? 0) > 0) return '_a0';
      // standing: the breath, offset per troop so a squad does not shift its weight as one body
      return this.idles ? idleTag(u.time + u.id * 0.41) : '';
    }
    if (away) return ftag('u', Math.min(BACK_FRAMES - 1, Math.floor(ph * BACK_FRAMES)));
    return ftag('w', Math.min(WALK_FRAMES - 1, Math.floor(ph * WALK_FRAMES)));
  }

  /** The troop has fallen: `k` 0..1 over DEATH_S. It goes over backwards on its heels, as a
   *  knocked piece does, and fades; its base and shadow go with it.
   *
   *  With the topple rendered (`_d0.._d2`) the model itself is what turns, so the piece
   *  foreshortens as it goes down, its soles come round towards us and its face ends up at the
   *  sky. Spinning the standing picture in its own plane - what this did, and all it could do
   *  with one drawn view - kept the figure standing while the photograph of it rotated, which is
   *  the sheet of paper again. That is still the fallback for a troop with no frames in the
   *  atlas (?only3's stand-ins). */
  dieFrame(k: number, face: number): void {
    const e = easeOutQuad(k);
    const fade = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
    this.flash.visible = false;
    this.hp.g.visible = false;
    if (this.falls) {
      const tag = fallTag(k);
      if (tag !== this.kTag) {
        this.kTag = tag;
        const t = atlas.unitTex(this.kType as UnitKey, this.kTeam, tag);
        this.body.texture = t;
        if (this.cast) this.cast.texture = t;
      }
      // the drawn frames carry the tip, so the sprite is left upright and at its full width:
      // all that is left for the transform is which way it faces - the way it is turned right
      // now, not the way it was turning to. A piece killed mid-turn is drawn head-on (`_t0`),
      // and reading the target would mirror it to the far profile on the frame it died, with
      // its cast shadow left facing the other way.
      this.body.rotation = 0;
      this.body.scale.x = ((this.faceCur < 0 ? -1 : 1) * PIC_K) / PPU;
    } else {
      if (this.kTag) {                // it falls as the carved piece it is, not mid-stride
        this.kTag = '';
        this.body.texture = this.still;
        if (this.cast) this.cast.texture = this.still;
      }
      this.body.rotation = -face * 1.35 * e;
    }
    this.body.alpha = fade;
    this.shadow.alpha = fade;
    if (this.cast) this.cast.alpha = CAST.alpha * fade * (1 - e);
    this.ring.visible = false;
    this.tag?.hide();
  }

  /** Shows the count of the squad it leads (`n` at least SQUAD_MIN), or hides it (`n` 0): beside
   *  its shoulder, below the hp bar, in its side's colour. */
  squad(n: number, team: number, zoom: number): void {
    if (n <= 0) {
      this.tag?.hide();
      return;
    }
    if (!this.tag) {
      this.tag = new SquadTag();
      this.root.addChild(this.tag.root);
    }
    this.tag.root.position.set(0.5, this.top + 0.28);
    this.tag.show(n, team, zoom);
  }

  /** Picture height of the troop shown, view units. */
  get height(): number {
    return this.h;
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
