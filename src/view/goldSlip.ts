// 金币不足 as a slip on the gold pill (alerts.ts has the why and the curves;
// the pill's place is hud.ts's, handed over each frame as Juice.goldPill).

import { Container } from 'pixi.js';
import { T } from '../shared/i18n';
import { GOLD_RED, REPEAT_GAP, SLIP_LIFE, SLIP_PEAK, SLIP_POP, slipLook, slipShift, slipTip, type Span } from './alerts';
import type { Frame, GoldPill } from './frame';
import { motion } from './motion';
import { fitWidth, label, liveGraphics, setLabel } from './pen';
import { UI } from './viewConst';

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
   *  again. Returns whether the quiet repeat sound may play (`now`: real seconds, renderer.ts wallTime). */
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

  /** `pill`: the gold pill as hud.ts drew it this frame (Juice.goldPill, its shake included, so
   *  the slip moves with it), null with the HUD hidden. `hint`: the hint slip's edges when it
   *  shows, which the slip must not cover (it goes above it instead, alerts.ts slipTip). */
  draw(f: Frame, pill: GoldPill | null, hint: Span | null): void {
    this.t += f.dt;
    const look = slipLook(this.t, motion.reduce());
    this.root.visible = look.alpha > 0 && !f.ui.covered && pill !== null;
    if (!this.root.visible || !pill) return;
    const cam = f.cam;
    const fs = Math.max(12, Math.min(16, pill.fs * 0.66));
    setLabel(this.text, T('needGold'), { size: fs, color: '#ffffff', weight: 900, stroke: 'rgba(0,0,0,0.35)' });
    this.text.scale.set(1);
    fitWidth(this.text, cam.W - 40);
    const tw = this.text.width + fs * 1.4, th = fs * 1.9, tail = Math.round(fs * 0.45);
    // the tail's tip touches the pill's top edge; with the hint in the way, the slip clears it instead
    const at = slipTip(pill.y, (th + 2) * SLIP_PEAK, tail * SLIP_PEAK, hint);
    const tipY = at.y, tailOn = at.tail;
    // the tail on the pill's middle; the body slides to stay on screen (the pill may sit off centre)
    const cx = pill.x + pill.w / 2;
    const dx = slipShift(cx, (tw / 2) * SLIP_PEAK, cam.W, tw / 2 - th / 2 - tail);
    const p = this.bg.p.clear();
    const bot = -(tailOn ? tail : 0);
    p.rrect(dx - tw / 2, bot - th + 2, tw, th, th / 2, 'rgba(0,0,0,0.3)');
    p.rrect(dx - tw / 2, bot - th, tw, th, th / 2, UI.rail, GOLD_RED, 2);
    if (tailOn) p.poly([-tail, bot - 1, tail, bot - 1, 0, 0], UI.rail, GOLD_RED, 2);
    if (tailOn) p.rect(-tail + 1.5, bot - 2.5, tail * 2 - 3, 3, UI.rail);
    this.text.position.set(dx, bot - th / 2);
    this.root.position.set(cx, tipY);
    this.root.scale.set(look.scale);
    this.root.alpha = look.alpha;
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
