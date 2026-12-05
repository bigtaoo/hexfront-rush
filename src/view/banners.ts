// The big banners across the field (the countdown, 开战！, a legendary roll, the result), out of
// overlays.ts. Every banner lives one of three lengths, so the game has one rhythm for "a beat",
// "a moment" and "something to read"; each pops in on easeOutBack and fades out on easeIn over the
// same quarter second, its band going a little before its words so the text is the last thing seen.
// With reduced motion (motion.ts) the pop goes and the fades stay.

import { Container, type Text } from 'pixi.js';
import { clamp01, easeInQuad, easeOutBack } from './ease';
import type { Frame } from './frame';
import { motion } from './motion';
import { label, liveGraphics, setLabel } from './pen';

/** The three banner lengths, seconds. Short: one beat of the countdown (under its 1 s step, so two
 *  numbers never stand on each other). Medium: a moment (开战！, a lucky roll, a map event, a quest).
 *  Long: a line to read (the siege, a boss, the result). */
export const BANNER_LIFE = { short: 0.9, medium: 1.5, long: 2.2 } as const;
export type BannerTier = keyof typeof BANNER_LIFE;
/** The fade out, and how much sooner than the words the band starts fading. */
export const BANNER_FADE = 0.25, BAND_LEAD = 0.1;
/** The pop in (s), and the fade in (s) that goes with it. */
const POP_S = 0.32, IN_S = 0.12;
/** The pop's height (bannerLook's biggest scale, easeOutBack at 2.2): what a banner is fitted at. */
export const BANNER_PEAK = 1.062;
/** The side margin a banner keeps, px, all through its pop. */
const BANNER_MARGIN = 12;
/** How much a banner `w` px wide (at scale 1) is shrunk on a screen `W` wide so that it stays
 *  inside the margins at its pop's height (`calm`: no pop). */
export function bannerFit(W: number, w: number, calm = false): number {
  return Math.min(1, (W - BANNER_MARGIN * 2) / (Math.max(1, w) * (calm ? 1 : BANNER_PEAK)));
}

export interface BannerOpts {
  size?: number;
  /** One of the three lengths. A bare number of seconds (online.ts, rival.ts) is put in the
   *  nearest tier, so a banner cannot invent a fourth rhythm. */
  life?: BannerTier | number;
  color?: string;
  /** Fraction of the screen height of the text's middle (default 0.42). */
  y?: number;
  /** A full-width band behind the text. */
  band?: string;
  /** A thin rule along the band's two edges. A side's own colour belongs here, not in `band`:
   *  the fight banner used to wash the whole screen in team blue at 0.55, which over a pale board
   *  composited to a flat lavender bar across the middle of it -- a colour in nothing else the game
   *  draws, and read as a glitch rather than as "your side". The band stays the panels' wood, which
   *  is also what white text reads best on. */
  bandEdge?: string;
  stroke?: string;
}
interface Banner extends BannerOpts {
  text: string;
  t: number;
  life: number;
  /** Its words, made on its first frame in the size the screen asks for (made at 48 px in `add`
   *  and styled again at once, it was set twice before it was ever seen). */
  view: Text | null;
  /** The font size its words were last set in. */
  px: number;
}

/** How long a banner asked for with `life` lives: its tier's length. */
export function bannerLife(life: BannerTier | number | undefined): number {
  if (life === undefined) return BANNER_LIFE.medium;
  if (typeof life === 'string') return BANNER_LIFE[life];
  if (life <= (BANNER_LIFE.short + BANNER_LIFE.medium) / 2) return BANNER_LIFE.short;
  return life <= (BANNER_LIFE.medium + BANNER_LIFE.long) / 2 ? BANNER_LIFE.medium : BANNER_LIFE.long;
}

/** How a banner looks `t` s into a life of `life` s: its scale, its words' and its band's opacity. */
export function bannerLook(t: number, life: number, calm = false): { scale: number; text: number; band: number } {
  const fadeIn = clamp01(t / (calm ? BANNER_FADE : IN_S));
  const out = (lead: number) => 1 - easeInQuad((t - (life - BANNER_FADE - lead)) / BANNER_FADE);
  return {
    // from 0.6 to 1 with easeOutBack's overshoot (about 1.06 at its height)
    scale: calm ? 1 : 0.6 + 0.4 * easeOutBack(t / POP_S, 2.2),
    text: Math.min(fadeIn, out(0)),
    band: Math.min(fadeIn, out(BAND_LEAD)),
  };
}

export class BannerLayer {
  readonly band = liveGraphics();
  readonly box = new Container();
  private readonly list: Banner[] = [];

  add(text: string, opts: BannerOpts = {}): void {
    this.list.push({ ...opts, text, t: 0, life: bannerLife(opts.life), view: null, px: 0 });
  }

  reset(): void {
    for (const b of this.list) b.view?.destroy();
    this.list.length = 0;
  }

  /** `taken`: the spans of screen height already spoken for (the card popup), top to bottom. */
  draw(f: Frame, taken: [number, number][]): void {
    const W = f.cam.W, H = f.cam.H, dt = f.dt;
    // the finished ones dropped in place (a filter made a new list every frame)
    const list = this.list;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]!;
      b.t += dt;
      if (b.t < b.life) list[n++] = b;
      else b.view?.destroy();
    }
    list.length = n;
    const band = this.band.p.clear();
    const top = f.cam.hudTop + 4, bot = H - f.cam.hudBot - 4;
    const calm = motion.reduce();
    for (const b of this.list) {
      const look = bannerLook(b.t, b.life, calm);
      const base = (b.size || 48) * Math.min(1, W / 420);
      let view = b.view;
      if (!view || b.px !== base) {
        const o = { size: base, color: b.color || '#ffffff', weight: 900, stroke: b.stroke || 'rgba(0,0,0,0.65)' };
        if (view) setLabel(view, b.text, o);
        else {
          view = b.view = label(b.text, o);
          this.box.addChild(view);
        }
        b.px = base;
      }
      // a long banner (a boss's name in Russian on a phone held upright) shrinks to fit the screen's width
      view.scale.set(1);
      // the pop rides on the fitted size (it used to be capped by it, and a line that only just fit
      // lost its overshoot, one shrunk under 0.6 its whole pop); fitted at the pop's height, it
      // stays inside the margins all through it
      const fit = bannerFit(W, view.width, calm);
      const sc = look.scale * fit;
      // the room a banner takes, without its pop-in (which would shove the ones below it about),
      // and its band likewise: the band is the banner's place, the words pop inside it
      const fs = base * fit;
      const half = fs * 0.85;
      let cy = H * (b.y || 0.42);
      // a siege note and a map event at once wrote one on top of the other: each clears the ones
      // placed before it
      for (let k = 0; k < 3; k++) {
        let z = NaN;
        for (const o of taken) {
          if (cy + half > o[0] && cy - half < o[1]) {
            z = o[1];
            break;
          }
        }
        if (Number.isNaN(z)) break;
        cy = z + half;
      }
      // it never leaves the play area for the bars (crowded, it overlaps instead)
      cy = Math.max(top + half, Math.min(bot - half, cy));
      taken.push([cy - half, cy + half]);
      if (b.band && look.band > 0) {
        const by = cy - fs * 0.85, bh = fs * 1.7;
        band.a = look.band;
        band.rect(0, by, W, bh, b.band);
        if (b.bandEdge) {
          const e = Math.max(2, fs * 0.05);
          band.rect(0, by, W, e, b.bandEdge);
          band.rect(0, by + bh - e, W, e, b.bandEdge);
        }
        band.a = 1;
      }
      view.position.set(W / 2, cy);
      view.scale.set(sc);
      view.alpha = look.text;
    }
  }
}
