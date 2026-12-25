// The "new troop" card that pops up over the field when a barracks or a squad arrives (split out of
// overlays.ts, one class to a file; overlays.ts places it and fades it).

import { Container } from 'pixi.js';
import { T } from '../shared/i18n';
import { FP } from '../sim/fixed';
import { RARITY, UNITS, type UnitKey } from '../sim/rules';
import { fitWidth, label, liveGraphics, setLabel } from './pen';
import { UnitView } from './unitView';
import { RARITY_COLOR, UI } from './viewConst';

export interface CardPop {
  unit: UnitKey;
  rarity: number;
  /** What came: a barracks that keeps training them (0), or n troops at once. */
  n?: number;
  t: number;
  life: number;
}
/** The card itself: the troop's picture on the left, its name, rarity and what came on the right. */
export class CardView {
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
      // the picture, shadow and all, fits the card's left square: measured by what is drawn, not
      // by the padded canvas (D170)
      const b = this.unit.drawnBounds();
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
