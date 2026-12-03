// Screen-space juice over the field and the HUD: damage numbers (repeat hits on one target merge
// and re-pop), coins flying to the gold pill, the tutorial hand and hint pill, the "new troop"
// card popup and the big banners (countdown, FIGHT!, results). After Potion Siege's fly.ts and
// floaters and Holy Kicker's merged numbers and onboarding finger.

import { Container, Sprite } from 'pixi.js';
import { T } from '../app/i18n';
import type { Tile } from '../sim/map';
import { FP } from '../sim/fixed';
import { PHASE_PLAY, RARITY, UNITS, type UnitKey } from '../sim/rules';
import { atlas } from './art';
import { BannerLayer, type BannerOpts } from './banners';
import { Marks } from './bodies';
import { easeInQuad, easeOutCubic } from './ease';
import { AGE_PRI, textW, type LiveBox } from './floatLayout';
import type { Frame, Juice } from './frame';
import { Num, snapPx } from './digits';
import { motion } from './motion';
import { fitWidth, label, liveGraphics, setLabel } from './pen';
import { UnitView } from './unitView';
import { RARITY_COLOR, UI } from './viewConst';

export type { BannerOpts } from './banners';
export interface CardPop {
  unit: UnitKey;
  rarity: number;
  /** What came: a barracks that keeps training them (0), or n troops at once. */
  n?: number;
  t: number;
  life: number;
}
interface DmgNum {
  v: number;
  x: number;
  y: number;
  t: number;
  /** Seconds left of its fade after the layout sent it off (a newer label wanted its place). */
  out?: number;
  color: string;
  view: Num;
}
interface FlyCoin {
  x0: number;
  y0: number;
  bend: number;
  t: number;
  life: number;
}

class CardView {
  readonly root = new Container();
  private bg = liveGraphics();
  private unit = new UnitView();
  private fig = new Container();
  private name = label('', { size: 17, color: '#ffffff', weight: 900, align: 'left' });
  private rar = label('', { size: 14, color: '#ffffff', weight: 900, align: 'left' });
  private what = label('', { size: 13, color: UI.dim, weight: 800, align: 'left' });
  private key = '';

  constructor() {
    this.fig.addChild(this.unit.root);
    this.fig.scale.set(34);
    this.root.addChild(this.bg.g, this.fig, this.name, this.rar, this.what);
  }
  show(cd: CardPop, team: number, x: number, y: number, k: number): void {
    const cw = 200, ch = 92;
    this.root.alpha = Math.max(0, k);
    this.root.position.set(x, y);
    const key = `${cd.unit}|${cd.rarity}|${team}|${cd.n ?? 0}`;
    if (key !== this.key) {
      this.key = key;
      const rc = RARITY_COLOR[cd.rarity] ?? '#ffffff';
      // The pop is a wooden token like everything else on the rails (viewConst UI), not a panel of
      // its own: its own dark brown and a bare 3 px rarity ring read as a cold hole punched in the
      // board for the two seconds it hangs there. So the rail's wood with the warm rim every token
      // carries, and the rarity colour kept as a line INSIDE it -- still the first thing the eye
      // gets off the card, without the card leaving the set.
      this.bg.p.clear()
        .rrect(0, 0, cw, ch, 14, UI.rail, UI.tokenRim, 3)
        .rrect(3.5, 3.5, cw - 7, ch - 7, 11, null, rc, 2);
      const def = UNITS[cd.unit];
      this.unit.update({
        type: cd.unit, team, s: def.size / FP, face: 1, lunge: false, bob: 0, flash: 0,
        hp: 1, own: true, id: 1, rarity: def.rarity, time: 0,
      });
      // the picture, shadow and all, fits the card's left square
      const b = this.unit.root.getLocalBounds();
      const fk = Math.min(72 / Math.max(0.01, b.width), 76 / Math.max(0.01, b.height));
      this.fig.scale.set(fk);
      this.fig.position.set(44 - (b.x + b.width / 2) * fk, ch / 2 - (b.y + b.height / 2) * fk);
      // the three lines live in the card's right half: a long troop name (Portuguese's
      // "Mago da Tempestade", French's "Colosse de pierre") ran off the card and over the field
      const room = cw - 88 - 10;
      setLabel(this.name, T('u_' + cd.unit), { size: 17, color: '#ffffff', weight: 900, align: 'left' });
      fitWidth(this.name, room);
      this.name.position.set(88, 24);
      setLabel(this.rar, T('r_' + RARITY[cd.rarity]), { size: 14, color: rc, weight: 900, align: 'left' });
      fitWidth(this.rar, room);
      this.rar.position.set(88, 48);
      setLabel(this.what, cd.n ? T('squad', { n: cd.n }) : T('barracks'), { size: 13, color: UI.dim, weight: 800, align: 'left' });
      fitWidth(this.what, room);
      this.what.position.set(88, 70);
    }
  }
}

/** The hint slip's paper, ink and wooden rim (the panels' own colours, index.html). */
const HINT_PAPER = '#fff6e2', HINT_INK = '#3b2412', HINT_RIM = '#6e4320';

/** How the gold pill's pop settles: a land (1) in 0.2 s, a spend's dip (-0.5) in 0.125 s, each on
 *  easeOut (fast first, then softly home), from wherever it stands now. */
export function popDecay(v: number, dt: number): number {
  if (v > 0) {
    const u = Math.min(1, 1 - Math.sqrt(Math.min(1, v)) + dt * 5);
    return (1 - u) * (1 - u);
  }
  if (v < 0) {
    const u = Math.min(1, 1 - Math.sqrt(Math.min(1, -v / 0.5)) + dt * 8);
    return u >= 1 ? 0 : -0.5 * (1 - u) * (1 - u);
  }
  return 0;
}

/** The card popup's presence `t` s into a life of `life` s: in over 0.2 s on easeOut, out over the
 *  last 0.25 s on easeIn. It is the card's opacity and how far its slide in has got. */
export function cardLook(t: number, life: number): number {
  return easeOutCubic(t * 5) * (1 - easeInQuad(1 - (life - t) * 4));
}

/** How soon a second hit on a target must come to add to its number rather than start a new one. */
const MERGE_S = 0.4;

/** A damage number's life (seconds); it fades out over the last third of it. */
export const DMG_LIFE = 0.9;
/** How a damage number floats and how big it is drawn (view units, and pixels per view unit).
 *  It used to lift 0.9 and rise another 0.63 at half a tile tall, which put it a whole row above
 *  the thing it belonged to -- over a besieged castle that is exactly where the two offer cards
 *  hang, so the biggest numbers of the match covered the prices the player had to read right then.
 *  Now it stays on its own tile: at its tallest, mid-pop, its top edge is still clear of the card
 *  bottom in the row above (-1.5 + 0.47 = -1.03 in the target's own units). */
const DMG_LIFT = 0.4, DMG_RISE = 0.33, DMG_H = 0.4, DMG_MIN_PX = 13;
/** The tallest a number may be drawn, whatever the zoom. The 13 px floor keeps it readable on a
 *  board drawn small, but on the overview scale (about 15 px a tile) that floor alone was two
 *  thirds of a tile and walked back into the row above; the cap wins over it. */
const DMG_H_MAX = 0.62;
/** The pop's extra size at the moment of a hit, and how long it takes to settle (seconds). */
export const DMG_POP_K = 0.4, DMG_POP_S = 0.17;
/** The fade of a number the float layout sent off to make room (seconds). */
const DMG_OUT = 0.12;

/** A damage number's extra size `age` s after its hit (or the merge that re-popped it): it lands
 *  big and settles on easeOut. Nothing with reduced motion. */
export function dmgPop(age: number, calm = false): number {
  return calm ? 0 : DMG_POP_K * (1 - easeOutCubic(age / DMG_POP_S));
}

/** A damage number's opacity `age` s in: whole, then gone over the last third on easeIn. */
export function dmgAlpha(age: number): number {
  return 1 - easeInQuad((age - DMG_LIFE * (2 / 3)) / (DMG_LIFE / 3));
}

/** How far above its target a damage number floats, and how tall it is drawn, `age` seconds
 *  after the hit on a camera of `scale` pixels per view unit. The rise slows on easeOut, as the
 *  floaters' does; with reduced motion it holds at the lift. */
export function dmgLook(age: number, scale: number, calm = false): { lift: number; px: number } {
  return {
    lift: DMG_LIFT + (calm ? 0 : easeOutCubic(age / DMG_LIFE) * DMG_LIFE * DMG_RISE),
    px: Math.min(Math.max(DMG_MIN_PX, scale * DMG_H), scale * DMG_H_MAX),
  };
}

export class Overlays {
  readonly root = new Container();
  private dmgBox = new Container();
  private coinG = liveGraphics();
  private ringG = liveGraphics();
  private hand = new Sprite(atlas.tex('hand'));
  private pill = liveGraphics();
  private hintText = label('', { size: 16, color: HINT_INK, weight: 900 });
  private cardView = new CardView();
  private banners = new BannerLayer();
  private dmg = new Map<number, DmgNum>();
  private coins: FlyCoin[] = [];
  /** The hint slip's top edge while it shows (screen px), for what must not cover it. */
  hintTop: number | null = null;
  card: CardPop | null = null;
  hint: string | null = null;
  /** The tile the tutorial hand points at. */
  guide: Tile | null = null;
  /** Where the tutorial wants the player to get to (a map event): marked, never tapped. */
  goal: Tile | null = null;

  constructor(private juice: Juice) {
    this.hand.anchor.set(HAND_TIP_X, 1);
    // Ordered by how long a thing lives, longest first: the standing furniture at the bottom, the
    // things that flash and are gone on top. A damage number is on screen for well under a second
    // and it is the one piece of feedback that has to arrive on the frame it is about -- it used to
    // sit UNDER the hint line, the tutorial hand and the pick-up card, any of which could eat it at
    // the exact moment a fight turned. The tug band and the banner stay above everything, as they
    // always have: they are the match talking, not the field.
    this.root.addChild(this.cardView.root, this.pill.g, this.hintText, this.hand, this.ringG.g, this.dmgBox, this.coinG.g, this.banners.band.g, this.banners.box);
  }

  reset(): void {
    this.hint = null;
    this.guide = null;
    this.goal = null;
    this.card = null;
    this.hintTop = null;
    this.banners.reset();
    for (const d of this.dmg.values()) d.view.destroy();
    this.dmg.clear();
    this.coins = [];
  }

  banner(text: string, opts: BannerOpts = {}): void {
    this.banners.add(text, opts);
  }

  /** `n` coins fly from a screen point to the gold pill; it pops as each lands. */
  coinFly(sx: number, sy: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.coins.push({
        x0: sx + (Math.random() - 0.5) * 16, y0: sy + (Math.random() - 0.5) * 10,
        bend: (Math.random() - 0.5) * 140, t: -i * 0.07, life: 0.55 + Math.random() * 0.12,
      });
    }
  }

  /** Whether a hit on `id` now adds to the number already up for it (and so needs no new place). */
  merging(id: number): boolean {
    const d = this.dmg.get(id);
    return !!d && d.t < MERGE_S && d.out === undefined;
  }

  /** A damage number at a view point; hits on the same target within MERGE_S add up and re-pop. */
  damageNumber(id: number, x: number, y: number, amount: number, color: string): void {
    const d = this.dmg.get(id);
    if (d && this.merging(id)) {
      d.v += amount;
      d.t = 0;
      d.x = x;
      d.y = y;
      return;
    }
    if (d) d.view.destroy();
    const view = new Num();
    this.dmgBox.addChild(view);
    this.dmg.set(id, { v: amount, x, y, t: 0, color, view });
  }

  /** The damage numbers up now, as boxes for the float layout (view units). */
  floatBoxes(out: LiveBox[], scale: number): void {
    for (const [id, d] of this.dmg) {
      if (d.out !== undefined) continue;
      const look = dmgLook(d.t, scale, motion.reduce());
      const h = look.px / scale;
      out.push({
        x: d.x, y: d.y - look.lift, w: textW(String(Math.round(d.v)), h), h, pri: 1 - (AGE_PRI * d.t) / DMG_LIFE,
        evict: () => {
          const e = this.dmg.get(id);
          if (e === d) d.out = DMG_OUT;
        },
        refresh: () => {},
      });
    }
  }

  draw(f: Frame): void {
    const dt = f.dt, cam = f.cam, J = this.juice;
    const W = cam.W, H = cam.H;
    const play = f.eng.phase === PHASE_PLAY && !f.ui.covered;
    const calm = motion.reduce();
    J.goldPop = calm ? 0 : popDecay(J.goldPop, dt);
    if (J.goldShake > 0) J.goldShake = Math.max(0, J.goldShake - dt);
    // damage numbers
    // under a panel they are match furniture like the bars: they age out of sight rather
    // than floating over the result card
    this.dmgBox.visible = !f.ui.covered;
    for (const [id, d] of this.dmg) {
      d.t += dt;
      if (d.out !== undefined) d.out -= dt;
      if (d.t > DMG_LIFE || (d.out !== undefined && d.out <= 0)) {
        d.view.destroy();
        this.dmg.delete(id);
        continue;
      }
      const look = dmgLook(d.t, cam.scale, calm);
      const p = cam.worldToScreen(d.x, d.y - look.lift);
      // this layer is over the HUD: a fight at the field's top edge floated its numbers onto the
      // clock and the tug bar, so a number shows only over the field
      d.view.visible = p.y > cam.hudTop + look.px * 0.6 && p.y < H - cam.hudBot - look.px * 0.6;
      if (!d.view.visible) continue;
      d.view.set(String(Math.round(d.v)), { h: look.px, tint: d.color });
      d.view.position.set(snapPx(p.x), snapPx(p.y));
      d.view.scale.set(1 + dmgPop(d.t, calm));
      d.view.alpha = dmgAlpha(d.t) * (d.out === undefined ? 1 : Math.max(0, d.out / DMG_OUT));
    }
    this.flyCoins(f);
    this.drawGuide(f, play);
    // hint pill
    const showHint = !!this.hint && play;
    this.pill.p.clear();
    this.hintText.visible = showHint;
    this.hintTop = null;
    if (showHint) {
      const fs = Math.min(18, W / 26);
      setLabel(this.hintText, this.hint!, { size: fs, color: HINT_INK, weight: 900 });
      // a long hint (German, Russian) wraps onto a second line instead of running off a phone's edges;
      // breakWords lets Chinese and Japanese, which have no spaces, break between characters
      const maxW = Math.min(W - 24, 760);
      const st = this.hintText.style;
      if (!st.wordWrap || st.wordWrapWidth !== maxW - 30) {
        st.wordWrap = true;
        st.breakWords = true;
        st.wordWrapWidth = maxW - 30;
      }
      const tw = Math.min(maxW, this.hintText.width + 30);
      const th = Math.max(fs * 2, this.hintText.height + fs * 0.5);
      const yb = H - cam.hudBot - 34 + fs;
      // a paper slip in a wooden rim, like the panels (it was a flat yellow strip, the one thing on
      // screen in no material); it breathes by its rim, not by flashing its whole face
      const a = 0.75 + 0.25 * Math.sin(f.time * 5);
      const pr = Math.min(fs, th / 2);
      this.pill.p.rrect(W / 2 - tw / 2, yb - th + 3, tw, th, pr, HINT_RIM);
      this.pill.p.rrect(W / 2 - tw / 2, yb - th, tw, th, pr, HINT_PAPER, `rgba(110,67,32,${a.toFixed(3)})`, 3);
      this.hintText.position.set(W / 2, yb - th / 2 + 1);
      this.hintTop = yb - th;
    }
    // the card for a barracks / mystery roll
    const cd = this.card;
    if (cd) {
      cd.t += dt;
      if (cd.t >= cd.life) this.card = null;
      else {
        const k = cardLook(cd.t, cd.life);
        // a landscape phone has no height for the card above the banners' row: it sits top left
        this.cardView.show(cd, f.local, this.cardLeft(f) ? 14 : W / 2 - 100, cam.hudTop + 14 - (calm ? 0 : (1 - k) * 30), k);
      }
    }
    this.cardView.root.visible = !!this.card;
    // what a banner must clear: the card popup (on a landscape phone 0.32 of the height is inside
    // it, and "Lucky!" comes with the card)
    this.banners.draw(f, this.card && !this.cardLeft(f) ? [[0, cam.hudTop + 14 + 92 + 4]] : []);
  }

  private flyCoins(f: Frame): void {
    const p = this.coinG.p.clear();
    const to = this.juice.goldAt;
    if (!to) {
      this.coins.length = 0;
      return;
    }
    const r = Math.max(6, f.cam.hudBot * 0.09);
    // quadratic bezier with a sideways bend, eased in so they snap into the pill
    this.coins = this.coins.filter((k) => {
      k.t += f.dt;
      if (k.t < 0) return true;
      const u = Math.min(1, k.t / k.life), e = easeInQuad(u);
      const mx = (k.x0 + to.x) / 2 + k.bend, my = Math.min(k.y0, to.y) - 60;
      const x = (1 - e) * (1 - e) * k.x0 + 2 * (1 - e) * e * mx + e * e * to.x;
      const y = (1 - e) * (1 - e) * k.y0 + 2 * (1 - e) * e * my + e * e * to.y;
      new Marks(p).coin(x, y, r * (1 + 0.3 * Math.sin(u * Math.PI)));
      if (u >= 1) {
        this.juice.goldPop = 1;
        return false;
      }
      return true;
    });
  }

  /** The tutorial hand: taps the guided tile, with a ring on each tap. The goal, if there is one,
   *  gets a ring of its own that breathes in place and never shrinks to a point: it says "here",
   *  not "tap" -- a goal is out of reach by definition, and the hand's tap ring on it read as an
   *  invitation to tap something that does nothing. */
  private drawGuide(f: Frame, play: boolean): void {
    const rp = this.ringG.p.clear();
    const cam = f.cam;
    const goal = this.goal && play ? cam.tv[this.goal.i] : null;
    if (goal) {
      const g = cam.worldToScreen(goal.x, goal.y);
      const b = 0.5 + 0.5 * Math.sin(f.time * 3);
      const r = Math.max(14, cam.scale * 0.62) * (1 + 0.06 * b);
      rp.circle(g.x, g.y, r, null, `rgba(255,214,102,${(0.55 + 0.35 * b).toFixed(3)})`, 3);
    }
    const at = this.guide && play ? cam.tv[this.guide.i] : null;
    this.hand.visible = !!at;
    if (!at) return;
    const p = cam.worldToScreen(at.x, at.y);
    const u = (f.time * 1.1) % 1;
    const press = u < 0.25 ? u / 0.25 : u < 0.4 ? 1 : Math.max(0, 1 - (u - 0.4) / 0.3);
    const s = Math.max(20, cam.scale * 0.7);
    if (u > 0.25 && u < 0.85) {
      const k = (u - 0.25) / 0.6;
      rp.circle(p.x, p.y, s * (0.3 + k * 0.9), null, `rgba(255,255,255,${(1 - k).toFixed(3)})`, 3);
    }
    this.hand.scale.set((s * HAND_S) / HAND_PX);
    // the fingertip taps the card's top edge and the whole hand stands above it: the hand used to
    // reach up from below and sit on the price the player was being taught to read, and a tip in
    // the middle of the tile buries the glyph under the fist (the picture is 1.3 tiles tall)
    const gy = p.y - cam.scale * 0.55;
    this.hand.position.set(p.x, gy - s * 0.45 * (1 - press));
  }

  /** On a short landscape screen the card popup goes top left instead of top centre. */
  private cardLeft(f: Frame): boolean {
    return f.cam.H < 560 && f.cam.W > f.cam.H * 1.25;
  }

  destroy(): void {
    this.reset();
    this.root.destroy({ children: true });
  }
}

/** The tutorial hand (art/ui/src/hand.png, packed into the atlas): a painted wooden mannequin
 *  hand, the finger already pointing down and to the left, so nothing here rotates it. It replaces
 *  a dozen strokes of vector fist -- an outline, three creases and a cuff, rebuilt on every zoom --
 *  that still read as a white blob on a stick. `HAND_TIP` is where the fingertip sits inside that
 *  picture, measured off its alpha: anchoring there puts the tip on the tile, press bob and all. */
const HAND_PX = 256, HAND_S = 2.6, HAND_TIP_X = 0.082;
