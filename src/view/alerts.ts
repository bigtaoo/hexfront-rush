// Two warnings that live in screen space, not on the board.
//
// 金币不足 is a slip on the gold pill, not a word floated off the tapped card: the card is where
// the finger is (so under it, on a phone), and the problem is in the pill. The slip grows out of the
// pill's top edge, shakes with it and shares its red rim, so the pill and the slip read as one
// thing saying "this, here, is short". A second tap inside the same window adds a light shake and
// keeps the slip up; it never stacks a second slip.
//
// The castle under attack while the camera is somewhere else: a red glow on the edge of the field
// facing the castle, with a chevron pointing at it. It sits under the HUD's rails, so a castle off
// the top or bottom of the field glows out from behind the bar.

import { Container, FillGradient } from 'pixi.js';
import { T } from '../app/i18n';
import type { Camera } from './camera';
import { clamp01, easeInQuad, easeOutBack, easeOutQuad } from './ease';
import type { Frame } from './frame';
import { reduceMotion } from './motion';
import { fitWidth, label, liveGraphics, setLabel } from './pen';
import { UI } from './viewConst';

/** The gold pill's red rim (hud.ts draws it on the pill while `goldFlash` lasts). */
export const GOLD_RED = '#f87171';
/** The frame bezel hud.ts puts around its slots. */
const BEZEL = 3;

/** Where the gold pill sits at rest, screen pixels: its box and the font size it is drawn at.
 *  The same sums as hud.ts's bottom panel (one place to keep them, so the slip stands on the pill
 *  wherever the HUD squeezes it). */
export function goldPillRect(cam: Pick<Camera, 'W' | 'H' | 'hudBot'>): { x: number; y: number; w: number; h: number; fs: number } {
  const fs = Math.max(14, Math.min(cam.hudBot * 0.4, (cam.hudBot / 2 - BEZEL - 1) / 0.75));
  const w = fs * 4.2, cy = cam.H - cam.hudBot / 2;
  return { x: cam.W / 2 - w / 2, y: cy - fs * 0.75, w, h: fs * 1.5, fs };
}

/** A refused buy's shake (Juice.goldShake), seconds; a repeat tap's lighter one. */
export const GOLD_SHAKE = 0.4, GOLD_SHAKE_LIGHT = 0.2;
/** How far the pill (and the slip on it) is pushed sideways with `s` s of shake left: a fast
 *  wobble whose size falls off on easeIn, so it settles rather than stopping dead. Nothing with
 *  reduced motion (the red rim says it alone). */
export function goldShakePx(s: number): number {
  if (!(s > 0) || reduceMotion()) return 0;
  return Math.sin(s * 60) * 22 * GOLD_SHAKE * easeInQuad(s / GOLD_SHAKE);
}

/** How long the slip stays (the same window as the repeat tap, game.ts needGoldT), its fade in,
 *  its pop and its fade out, seconds. */
export const SLIP_LIFE = 1.2;
const SLIP_IN = 0.12, SLIP_POP = 0.28, SLIP_OUT = 0.25;
/** The least time between two quiet repeat-tap sounds, seconds. */
export const REPEAT_GAP = 0.45;

/** The slip's look `t` s into its life: its opacity and scale. */
export function slipLook(t: number, calm = false): { alpha: number; scale: number } {
  if (!(t >= 0) || t >= SLIP_LIFE) return { alpha: 0, scale: 1 };
  const inK = clamp01(t / SLIP_IN), out = 1 - easeInQuad((t - (SLIP_LIFE - SLIP_OUT)) / SLIP_OUT);
  return { alpha: Math.min(inK, out), scale: calm ? 1 : 0.7 + 0.3 * easeOutBack(t / SLIP_POP, 2) };
}

export class GoldSlip {
  readonly root = new Container();
  private bg = liveGraphics();
  private text = label('', { size: 14, color: '#ffffff', weight: 900 });
  private t = SLIP_LIFE;
  private soundAt = -Infinity;

  constructor() {
    this.root.addChild(this.bg.g, this.text);
    this.root.visible = false;
  }

  /** A refused buy. `again`: a repeat inside the window, which keeps the slip up without popping it
   *  again. Returns whether the quiet repeat sound may play (`now`: the view clock, s). */
  show(again: boolean, now: number): boolean {
    if (!again || this.t >= SLIP_LIFE) this.t = 0;
    else this.t = Math.min(this.t, SLIP_POP);
    if (!again) return false;
    if (now - this.soundAt < REPEAT_GAP) return false;
    this.soundAt = now;
    return true;
  }

  reset(): void {
    this.t = SLIP_LIFE;
    this.root.visible = false;
  }

  /** `shake`: Juice.goldShake. `hintTop`: the top of the hint slip when it shows, which the slip
   *  must not cover (it goes above it instead). */
  draw(f: Frame, shake: number, hintTop: number | null): void {
    this.t += f.dt;
    const look = slipLook(this.t, reduceMotion());
    this.root.visible = look.alpha > 0 && !f.ui.covered;
    if (!this.root.visible) return;
    const cam = f.cam, pill = goldPillRect(cam);
    const fs = Math.max(12, Math.min(16, pill.fs * 0.66));
    setLabel(this.text, T('needGold'), { size: fs, color: '#ffffff', weight: 900, stroke: 'rgba(0,0,0,0.35)' });
    this.text.scale.set(1);
    fitWidth(this.text, cam.W - 40);
    const tw = this.text.width + fs * 1.4, th = fs * 1.9, tail = Math.round(fs * 0.45);
    // the tail's tip touches the pill's top edge; with the hint up, the slip clears it instead
    let tipY = pill.y - 1, tailOn = true;
    if (hintTop !== null && tipY - tail - th < hintTop + th && tipY > hintTop - 4) {
      tipY = hintTop - 6;
      tailOn = false;
    }
    const p = this.bg.p.clear();
    const bot = -(tailOn ? tail : 0);
    p.rrect(-tw / 2, bot - th + 2, tw, th, th / 2, 'rgba(0,0,0,0.3)');
    p.rrect(-tw / 2, bot - th, tw, th, th / 2, UI.rail, GOLD_RED, 2);
    if (tailOn) p.poly([-tail, bot - 1, tail, bot - 1, 0, 0], UI.rail, GOLD_RED, 2);
    if (tailOn) p.rect(-tail + 1.5, bot - 2.5, tail * 2 - 3, 3, UI.rail);
    this.text.position.set(0, bot - th / 2);
    this.root.position.set(cam.W / 2 + goldShakePx(shake), tipY);
    this.root.scale.set(look.scale);
    this.root.alpha = look.alpha;
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}

/** How long the castle glow takes to die away, its rise, and the least time between two cues. */
export const EDGE_LIFE = 0.9;
const EDGE_IN = 0.08;
export const CASTLE_CUE_GAP = 2;

/** The glow's strength `t` s after the last hit on the castle. */
export function edgeLook(t: number): number {
  if (!(t >= 0) || t >= EDGE_LIFE) return 0;
  return t < EDGE_IN ? easeOutQuad(t / EDGE_IN) : easeInQuad(1 - (t - EDGE_IN) / (EDGE_LIFE - EDGE_IN));
}

/** The field: the screen between the two rails, `m` px in from every side. */
const field = (cam: Pick<Camera, 'W' | 'H' | 'hudTop' | 'hudBot'>, m: number) => ({
  x0: m, x1: cam.W - m, y0: cam.hudTop + m, y1: cam.H - cam.hudBot - m,
});

/** Whether a screen point is on the field, `m` px in from its edges. */
export function onField(cam: Pick<Camera, 'W' | 'H' | 'hudTop' | 'hudBot'>, x: number, y: number, m = 0): boolean {
  const r = field(cam, m);
  return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

/** Where the line from the field's middle towards (x, y) leaves the field, `m` px in from its
 *  edges, and the line's angle. */
export function edgePoint(cam: Pick<Camera, 'W' | 'H' | 'hudTop' | 'hudBot'>, x: number, y: number, m = 0): { x: number; y: number; a: number } {
  const r = field(cam, m);
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const dx = x - cx, dy = y - cy;
  const a = Math.atan2(dy, dx);
  const kx = dx === 0 ? Infinity : (dx > 0 ? r.x1 - cx : r.x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? r.y1 - cy : r.y0 - cy) / dy;
  const k = Math.min(kx, ky, 1e9);
  return { x: cx + dx * k, y: cy + dy * k, a };
}

let GLOW: FillGradient | null = null;
const glow = (): FillGradient =>
  (GLOW ??= new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    colorStops: [
      { offset: 0, color: 'rgba(239,68,68,0.62)' },
      { offset: 0.45, color: 'rgba(220,38,38,0.3)' },
      { offset: 1, color: 'rgba(185,28,28,0)' },
    ],
    textureSpace: 'local',
  }));

export class CastleEdge {
  private live = liveGraphics();
  readonly root = this.live.g;
  private t = EDGE_LIFE;
  /** The castle, view units (the camera may pan while it glows). */
  private at: { x: number; y: number } | null = null;
  private cueAt = -Infinity;

  /** A hit on the local castle at view point (x, y). Glows if the castle is off the field; returns
   *  whether the cue may sound (off the field and CASTLE_CUE_GAP since the last). */
  hit(cam: Camera, x: number, y: number, now: number): boolean {
    const s = cam.worldToScreen(x, y);
    if (onField(cam, s.x, s.y, -cam.scale * 0.3)) return false;
    this.at = { x, y };
    this.t = 0;
    if (now - this.cueAt < CASTLE_CUE_GAP) return false;
    this.cueAt = now;
    return true;
  }

  reset(): void {
    this.t = EDGE_LIFE;
    this.at = null;
    this.live.p.clear();
  }

  draw(f: Frame): void {
    const p = this.live.p.clear();
    this.t += f.dt;
    const k = edgeLook(this.t);
    if (!this.at || k <= 0 || f.ui.covered || f.ui.demo) return;
    const cam = f.cam;
    const s = cam.worldToScreen(this.at.x, this.at.y);
    // the camera came round to it: the castle is in sight and says it all itself
    if (onField(cam, s.x, s.y, -cam.scale * 0.3)) {
      this.t = Math.max(this.t, EDGE_LIFE - 0.15);
      return;
    }
    const e = edgePoint(cam, s.x, s.y);
    const R = Math.max(70, Math.min(cam.W, cam.H - cam.hudTop - cam.hudBot) * 0.3);
    p.a = k;
    p.ellipse(e.x, e.y, R, R * 0.8, glow());
    // a chevron a little in from the edge, pointing at the castle
    const c = edgePoint(cam, s.x, s.y, 22);
    const ca = Math.cos(e.a), sa = Math.sin(e.a), z = 9;
    const tip = [c.x + ca * z, c.y + sa * z];
    const l = [c.x - ca * z + sa * z * 1.1, c.y - sa * z - ca * z * 1.1];
    const r = [c.x - ca * z - sa * z * 1.1, c.y - sa * z + ca * z * 1.1];
    p.line([l[0]!, l[1]!, tip[0]!, tip[1]!, r[0]!, r[1]!], 'rgba(0,0,0,0.35)', 6, 'round');
    p.line([l[0]!, l[1]!, tip[0]!, tip[1]!, r[0]!, r[1]!], '#fecaca', 3.5, 'round');
    p.a = 1;
  }

  destroy(): void {
    this.live.g.destroy();
  }
}
