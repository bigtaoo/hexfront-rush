// 金币不足 as a slip on the gold pill (alerts.ts has the why, the pill's place and the curves).

import { Container } from 'pixi.js';
import { T } from '../app/i18n';
import { goldPillRect, goldShakePx, GOLD_RED, REPEAT_GAP, SLIP_LIFE, SLIP_POP, slipLook } from './alerts';
import type { Frame } from './frame';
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
    const look = slipLook(this.t, motion.reduce());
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
