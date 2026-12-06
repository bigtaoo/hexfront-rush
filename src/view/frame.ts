// What every layer reads while drawing one frame, and the screen juice the HUD and the overlays share.

import type { Engine } from '../sim/engine';
import type { Camera } from './camera';
import type { Pt } from './viewConst';

export interface DrawUi {
  /** Seconds left of the red flash on the gold pill (a refused buy). */
  goldFlash?: number;
  /** The title screen's attract mode: fit the whole map, no overview button. */
  demo?: boolean;
  /** The player may move the camera (a match past its intro): the overview button shows. */
  look?: boolean;
  /** A panel covers the board (paused, or the result is up): the hint and the tutorial hand hide. */
  covered?: boolean;
}

/** The part of the view on screen, in view units, with margins for tall sprites. */
export interface Vis {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Frame {
  eng: Engine;
  /** How far the view is between the last two ticks. */
  alpha: number;
  dt: number;
  /** Seconds since the renderer started (animation phase). */
  time: number;
  ui: DrawUi;
  cam: Camera;
  vis: Vis;
  local: number;
}

export const inView = (v: Vis, x: number, y: number): boolean => x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1;

/** The gold pill as the HUD drew it this frame, screen pixels: its box (shake included) and the
 *  font size of its number. */
export interface GoldPill {
  x: number;
  y: number;
  w: number;
  h: number;
  fs: number;
}

/** Screen juice shared by the HUD and the overlays. */
export class Juice {
  /** Counter pop when coins land (>0) or gold is spent (<0). */
  goldPop = 0;
  /** Refuse shake when the player cannot afford something. */
  goldShake = 0;
  lastGold: number | null = null;
  /** Where flying coins land (the coin on the gold pill), screen pixels. */
  goldAt: Pt | null = null;
  /** The gold pill as drawn this frame (hud.ts), null while the HUD is hidden: the 金币不足 slip
   *  stands on it, so the two never part, wherever the HUD moves the pill or however far it lets
   *  it shake. */
  goldPill: GoldPill | null = null;
  /** Screen trauma 0..1; the offset grows with its square. */
  shake = 0;
  /** The card popup (a barracks or mystery roll) is up, as overlays.ts drew it last frame: it hangs
   *  under the top bar, where the first match's labels go (hudIntro.ts), and they wait for it. */
  cardUp = false;

  reset(): void {
    this.goldPop = 0;
    this.goldShake = 0;
    this.lastGold = null;
    this.goldAt = null;
    this.goldPill = null;
    this.shake = 0;
    this.cardUp = false;
  }
}
