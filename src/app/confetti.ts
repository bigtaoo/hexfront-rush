// The confetti thrown over the results board on a win (index.html #result .confetti, D164): a burst
// of painted paper bits from just above the title, thrown up and out and falling back under
// gravity, each turning as it goes. Each bit runs one Web Animation (anim.ts play) on a path that
// is sampled here from the throw, so no bit costs a frame of script. Reduced motion throws nothing;
// leaving the results (game.ts show) takes a throw still in the air down.

import { play } from './anim';

/** The bits' paints: the board's gold, leaf, brick, the blue team and the parchment. */
const PAINTS = ['#ffd76a', '#f0a92a', '#7cc24a', '#d9573a', '#3d8fe0', '#fffaf0'];
/** How many bits one win throws. */
const BITS = 56;
/** Keyframes along each bit's path: at 16 the arc is smooth at a bit's size. */
const STEPS = 16;
/** How long before they fly the bits are made (Confetti.throw). */
const MAKE_LEAD = 80;
/** Gravity in screen heights per second squared. */
const FALL = 1.6;

/** Throws the confetti into a layer of its own and clears it once the last bit is down. */
export class Confetti {
  /** The bits of the throw in the air, each with its flight. */
  private flights: Animation[] = [];
  /** The making of a throw still to come, then the clean-up of the throw in the air (0: none). */
  private timer = 0;
  /** The layer the throw in the air is in. */
  private layer: HTMLElement | null = null;

  /** Throws one burst into `layer` after `delay` ms (nothing when `calm`). The bits are made in a
   *  task of their own MAKE_LEAD ms before they fly: made with the results, their 56 animations
   *  were 28 ms of the frame the results came in on a Galaxy A16 (D195). */
  throw(layer: HTMLElement, calm: boolean, delay = 0): void {
    this.stop();
    layer.replaceChildren();
    if (calm) return;
    this.layer = layer;
    const lead = Math.min(delay, MAKE_LEAD);
    this.timer = window.setTimeout(() => this.burst(layer, lead), delay - lead);
  }

  /** Makes the bits and sets them flying after `delay` ms; the clean-up follows the last one down. */
  private burst(layer: HTMLElement, delay: number): void {
    const w = layer.clientWidth || window.innerWidth, h = layer.clientHeight || window.innerHeight;
    let longest = 0;
    for (let i = 0; i < BITS; i++) {
      const bit = document.createElement('i');
      bit.style.background = PAINTS[i % PAINTS.length]!;
      const size = 7 + Math.random() * 7;
      bit.style.width = `${size}px`;
      bit.style.height = `${size * (0.45 + Math.random() * 0.3)}px`;
      layer.appendChild(bit);
      const ms = 1700 + Math.random() * 1100;
      const at = delay + Math.random() * 160;
      longest = Math.max(longest, ms + at);
      const a = play(bit, this.path(w, h, ms), ms, at, { fill: 'both' });
      if (a) this.flights.push(a);
    }
    this.timer = window.setTimeout(() => this.stop(), longest + 100);
  }

  /** Takes the throw in the air down at once (the results left early, or a new throw). */
  stop(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    for (const a of this.flights) a.cancel();
    this.flights = [];
    this.layer?.replaceChildren();
    this.layer = null;
  }

  /** One bit's flight: thrown from around the board's top centre, up and out, then falling,
   *  spinning, fading out over its last fifth. */
  private path(w: number, h: number, ms: number): Record<string, string | number>[] {
    const x0 = w * (0.5 + (Math.random() - 0.5) * 0.18), y0 = h * 0.3;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = h * (0.7 + Math.random() * 0.75);
    const vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
    const spin = (Math.random() - 0.5) * 1440, flip = 360 + Math.random() * 720;
    const out: Record<string, string | number>[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const f = k / STEPS, t = (f * ms) / 1000;
      // air drag: the sideways throw dies away while the fall keeps going
      const x = x0 + vx * (1 - Math.exp(-1.6 * t)) / 1.6, y = y0 + vy * t + 0.5 * FALL * h * t * t;
      out.push({
        offset: f,
        opacity: f < 0.8 ? 1 : Math.round((1 - (f - 0.8) / 0.2) * 1000) / 1000,
        transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${Math.round(spin * f)}deg) rotateX(${Math.round(flip * f)}deg)`,
      });
    }
    return out;
  }
}
