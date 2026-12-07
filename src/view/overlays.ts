// Screen-space juice over the field and the HUD: damage numbers (repeat hits on one target merge
// and re-pop), coins flying to the gold pill, the tutorial hand and hint pill, the "new troop"
// card popup and the big banners (countdown, FIGHT!, results). After Potion Siege's fly.ts and
// floaters and Holy Kicker's merged numbers and onboarding finger.

import { Container, Sprite } from 'pixi.js';
import type { Tile } from '../sim/map';
import { PHASE_PLAY } from '../sim/rules';
import type { Span } from './alerts';
import { atlas } from './art';
import { BannerLayer, type BannerOpts } from './banners';
import { CardView, type CardPop } from './cardView';
import { Marks } from './bodies';
import { easeInQuad, easeOutCubic } from './ease';
import { AGE_PRI, textW, type LiveBox } from './floatLayout';
import type { Frame, Juice } from './frame';
import { snapPx, type Num, type NumOpts } from './digits';
import { NumPool } from './numPool';
import { motion } from './motion';
import { label, liveGraphics, Pen, setLabel } from './pen';
import { ShapePool } from './shapePool';

export type { BannerOpts } from './banners';
export type { CardPop } from './cardView';
interface DmgNum {
  v: number;
  x: number;
  y: number;
  t: number;
  /** Seconds since it was placed (a merge does not reset it): its hold, dmgPri. */
  age: number;
  /** Seconds left of its fade after the layout sent it off (a newer label wanted its place). */
  out?: number;
  color: string;
  view: Num;
  /** Its box in the float layout, made once with the number and refilled on each placement. */
  box: LiveBox;
  /** The text it shows, kept with the rounded value it was made for. */
  text: string;
  shown: number;
}

/** A hit whose number found no room when it came (another target's new number held the spot): it
 *  waits for room, adding up the target's later hits, instead of never being shown. */
export interface QueuedDmg {
  v: number;
  x: number;
  y: number;
  color: string;
  /** Seconds it has waited. */
  t: number;
}
interface FlyCoin {
  x0: number;
  y0: number;
  bend: number;
  t: number;
  life: number;
}

/** The hint slip's paper, ink and wooden rim (the panels' own colours, index.html). */
const HINT_PAPER = '#fff6e2', HINT_INK = '#3b2412', HINT_RIM = '#6e4320';
/** The goal's ring and the hand's tap ring: they breathe by the pen's alpha, not by a new colour
 *  string each frame. */
const GOAL_RING = '#ffd666', TAP_RING = '#ffffff';

/** The flying coin's drawn radius, px: it is scaled to the size it flies at. */
const COIN_R = 12;
const coinCtx = () => Pen.shared('coin|fly', (p) => new Marks(p).coin(0, 0, COIN_R));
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
/** How long a new damage number holds its place against another target's (seconds). */
export const DMG_HOLD = 0.45;
/** A damage number's weight in the float layout (floatLayout.ts), `age` s after it was placed and
 *  `t` after its last hit, against a newcomer for the same target (`own`) or another. For DMG_HOLD
 *  it weighs what another target's newcomer does, so that one waits (Overlays.enqueue): two targets
 *  side by side, both hit, used to knock each other's number off at every blow, neither living
 *  long enough to add up, a blink each. Its own target's next number, past MERGE_S, always takes
 *  its place (the hold is longer than MERGE_S, and would have dropped that hit); and past DMG_HOLD
 *  it ages as any label. */
export function dmgPri(age: number, t: number, own = false): number {
  return age < DMG_HOLD && !own ? 1 : 1 - (AGE_PRI * t) / DMG_LIFE;
}
/** The longest a queued number waits for room (seconds). Another target's hold lets it in within
 *  DMG_HOLD; only a word (a weightier label) can keep it out longer, and a number that late would
 *  no longer say which blow it was. */
export const QUEUE_MAX = 1;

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
  return { lift: dmgLift(age, calm), px: dmgPx(scale) };
}
/** dmgLook's lift alone (the draw loop asks it of every number, every frame, without an object). */
function dmgLift(age: number, calm: boolean): number {
  return DMG_LIFT + (calm ? 0 : easeOutCubic(age / DMG_LIFE) * DMG_LIFE * DMG_RISE);
}
/** dmgLook's height alone. */
function dmgPx(scale: number): number {
  return Math.min(Math.max(DMG_MIN_PX, scale * DMG_H), scale * DMG_H_MAX);
}

export class Overlays {
  readonly root = new Container();
  private dmgBox = new Container();
  /** Damage numbers done with, hidden in dmgBox and used again (D191). */
  private dmgPool = new NumPool(this.dmgBox);
  /** The coins in flight, each a Graphics on the one coin drawn once (shapePool.ts, D189). */
  private coinG = new ShapePool();
  /** The look handed to a damage number each frame, refilled rather than made anew. */
  private readonly numOpts: NumOpts = { h: 0 };
  private ringG = liveGraphics();
  private hand = new Sprite(atlas.tex('hand'));
  private pill = liveGraphics();
  private hintText = label('', { size: 16, color: HINT_INK, weight: 900 });
  private cardView = new CardView();
  private banners = new BannerLayer();
  private dmg = new Map<number, DmgNum>();
  private queue = new Map<number, QueuedDmg>();
  private readonly coins: FlyCoin[] = [];
  /** The hint slip's edges while it shows (screen px, its rim's shadow included), for what must not cover it. */
  hintBox: Span | null = null;
  private readonly hintSpan: Span = { top: 0, bottom: 0 };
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
    this.root.addChild(this.cardView.root, this.pill.g, this.hintText, this.hand, this.ringG.g, this.dmgBox, this.coinG.root, this.banners.band.g, this.banners.box);
  }

  reset(): void {
    this.hint = null;
    this.guide = null;
    this.goal = null;
    this.card = null;
    this.hintBox = null;
    this.banners.reset();
    for (const d of this.dmg.values()) this.dmgPool.give(d.view);
    this.dmg.clear();
    this.queue.clear();
    this.coins.length = 0;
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
    if (d) this.dmgPool.give(d.view);
    const view = this.dmgPool.take();
    const box: LiveBox = { x: 0, y: 0, w: 0, h: 0, pri: 0, evict: () => {}, refresh: () => {} };
    const n: DmgNum = { v: amount, x, y, t: 0, age: 0, color, view, box, text: '', shown: NaN };
    box.evict = () => {
      if (this.dmg.get(id) === n) n.out = DMG_OUT;
    };
    this.dmg.set(id, n);
  }

  /** The text of `d`'s value, made again only when its rounded value changes. */
  private dmgText(d: DmgNum): string {
    const v = Math.round(d.v);
    if (v !== d.shown) {
      d.shown = v;
      d.text = String(v);
    }
    return d.text;
  }

  /** Whether `id` has a number waiting for room (its new hits add to it rather than being placed). */
  queued(id: number): boolean {
    return this.queue.has(id);
  }

  /** A hit on `id` whose number found no room: it waits (QueuedDmg), adding to one already waiting. */
  enqueue(id: number, x: number, y: number, amount: number, color: string): void {
    const q = this.queue.get(id);
    if (!q) this.queue.set(id, { v: amount, x, y, color, t: 0 });
    else {
      q.v += amount;
      q.x = x;
      q.y = y;
      q.color = color;
    }
  }

  /** Each frame, before the draw: the waiting numbers that `place` finds room for go up, oldest
   *  first; one that has waited QUEUE_MAX gives up. */
  flushQueue(dt: number, place: (id: number, q: QueuedDmg) => boolean): void {
    for (const [id, q] of this.queue) {
      q.t += dt;
      if (place(id, q)) {
        this.queue.delete(id);
        this.damageNumber(id, q.x, q.y, q.v, q.color);
      } else if (q.t > QUEUE_MAX) this.queue.delete(id);
    }
  }

  /** The damage numbers up now, as boxes for the float layout (view units); `self`: the target the
   *  newcomer is for, whose own number does not hold against it (dmgPri). */
  floatBoxes(out: LiveBox[], scale: number, self = -1): void {
    const calm = motion.reduce(), h = dmgPx(scale) / scale;
    for (const [id, d] of this.dmg) {
      if (d.out !== undefined) continue;
      const b = d.box;
      b.x = d.x;
      b.y = d.y - dmgLift(d.t, calm);
      b.w = textW(this.dmgText(d), h);
      b.h = h;
      b.pri = dmgPri(d.age, d.t, id === self);
      out.push(b);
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
      d.age += dt;
      if (d.out !== undefined) d.out -= dt;
      if (d.t > DMG_LIFE || (d.out !== undefined && d.out <= 0)) {
        this.dmgPool.give(d.view);
        this.dmg.delete(id);
        continue;
      }
      const px = dmgPx(cam.scale);
      const sx = cam.ox + d.x * cam.scale, sy = cam.oy + (d.y - dmgLift(d.t, calm)) * cam.scale;
      // this layer is over the HUD: a fight at the field's top edge floated its numbers onto the
      // clock and the tug bar, so a number shows only over the field
      d.view.visible = sy > cam.hudTop + px * 0.6 && sy < H - cam.hudBot - px * 0.6;
      if (!d.view.visible) continue;
      const o = this.numOpts;
      o.h = px;
      o.tint = d.color;
      d.view.set(this.dmgText(d), o);
      d.view.position.set(snapPx(sx), snapPx(sy));
      d.view.scale.set(1 + dmgPop(d.t, calm));
      d.view.alpha = dmgAlpha(d.t) * (d.out === undefined ? 1 : Math.max(0, d.out / DMG_OUT));
    }
    this.flyCoins(f);
    this.drawGuide(f, play);
    // hint pill
    const showHint = !!this.hint && play;
    this.pill.p.clear();
    this.hintText.visible = showHint;
    this.hintBox = null;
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
      const pp = this.pill.p;
      pp.rrect(W / 2 - tw / 2, yb - th + 3, tw, th, pr, HINT_RIM);
      pp.rrect(W / 2 - tw / 2, yb - th, tw, th, pr, HINT_PAPER);
      pp.a = a;
      pp.rrect(W / 2 - tw / 2, yb - th, tw, th, pr, null, HINT_RIM, 3);
      pp.a = 1;
      this.hintText.position.set(W / 2, yb - th / 2 + 1);
      this.hintSpan.top = yb - th;
      this.hintSpan.bottom = yb + 3;
      this.hintBox = this.hintSpan;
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
    this.juice.cardUp = !!this.card;
    // what a banner must clear: the card popup (on a landscape phone 0.32 of the height is inside
    // it, and "Lucky!" comes with the card)
    this.banners.draw(f, this.card && !this.cardLeft(f) ? [[0, cam.hudTop + 14 + 92 + 4]] : []);
  }

  private flyCoins(f: Frame): void {
    const pool = this.coinG;
    pool.begin();
    this.flyCoinsOn(f, pool);
    pool.end();
  }
  private flyCoinsOn(f: Frame, pool: ShapePool): void {
    const to = this.juice.goldAt;
    if (!to) {
      this.coins.length = 0;
      return;
    }
    const r = Math.max(6, f.cam.hudBot * 0.09);
    // quadratic bezier with a sideways bend, eased in so they snap into the pill
    // the ones still flying are packed down in place: a filter made a new array every frame
    const coins = this.coins;
    let n = 0;
    for (let i = 0; i < coins.length; i++) {
      const k = coins[i]!;
      k.t += f.dt;
      if (k.t >= 0) {
        const u = Math.min(1, k.t / k.life), e = easeInQuad(u);
        const mx = (k.x0 + to.x) / 2 + k.bend, my = Math.min(k.y0, to.y) - 60;
        const x = (1 - e) * (1 - e) * k.x0 + 2 * (1 - e) * e * mx + e * e * to.x;
        const y = (1 - e) * (1 - e) * k.y0 + 2 * (1 - e) * e * my + e * e * to.y;
        const k1 = (r * (1 + 0.3 * Math.sin(u * Math.PI))) / COIN_R;
        pool.take(coinCtx(), x, y, 0, k1);
        if (u >= 1) {
          this.juice.goldPop = 1;
          continue;
        }
      }
      coins[n++] = k;
    }
    coins.length = n;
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
      const b = 0.5 + 0.5 * Math.sin(f.time * 3);
      const r = Math.max(14, cam.scale * 0.62) * (1 + 0.06 * b);
      rp.a = 0.55 + 0.35 * b;
      rp.circle(cam.ox + goal.x * cam.scale, cam.oy + goal.y * cam.scale, r, null, GOAL_RING, 3);
      rp.a = 1;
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
      rp.a = 1 - k;
      rp.circle(p.x, p.y, s * (0.3 + k * 0.9), null, TAP_RING, 3);
      rp.a = 1;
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
