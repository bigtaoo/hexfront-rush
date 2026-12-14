// The count a squad's leader carries (squads.ts, D215): "x5" in light digits on a dark plate rimmed
// in its side's colour, at the troop's shoulder, clear of its hp bar above. Made once per troop on
// the first frame it leads, then shown and hidden by alpha; the plate is a shared drawing per side
// and width, and the digits are Num's sprites, laid out again only when the count changes.

import { Container, Graphics } from 'pixi.js';
import { Num, type NumOpts } from './digits';
import { TEAM_LINE } from './groundLook';
import { Pen } from './pen';

/** The digits' height and the plate round them (view units). */
export const TAG_H = 0.3;
const PLATE_H = TAG_H * 1.3;
const DIGIT_W = TAG_H * 0.62;
const PAD = TAG_H * 0.3;
const INK = 'rgba(20,14,8,0.86)';

/** The plate's width for a count of `n` ("x" and its digits). */
export const tagW = (n: number): number => (1 + String(n).length) * DIGIT_W + 2 * PAD;

const plateCtx = (team: number, digits: number) =>
  Pen.shared(`squad|${team}|${digits}`, (p) => {
    const w = (1 + digits) * DIGIT_W + 2 * PAD;
    p.rrect(-w / 2, -PLATE_H / 2, w, PLATE_H, PLATE_H / 2, INK, TEAM_LINE[team] ?? '#ffffff', 0.05);
  });

export class SquadTag {
  readonly root = new Container();
  private plate = new Graphics();
  private num = new Num();
  private n = -1;
  private digits = -1;
  private team = -1;
  private readonly opts: NumOpts = { h: TAG_H, tint: '#fff7e0', screen: 1 };

  constructor() {
    this.root.addChild(this.plate, this.num);
  }

  /** Shows the count `n` for a troop of side `team`, the board drawn `zoom` px a unit. */
  show(n: number, team: number, zoom: number): void {
    this.root.alpha = 1;
    const digits = n >= 100 ? 3 : n >= 10 ? 2 : 1;
    if (team !== this.team || digits !== this.digits) this.plate.context = plateCtx(team, digits);
    this.team = team;
    this.digits = digits;
    if (n !== this.n || this.opts.screen !== zoom) {
      this.n = n;
      this.opts.screen = zoom;
      this.num.set(`x${n}`, this.opts);
    }
  }

  hide(): void {
    this.root.alpha = 0;
  }
}
