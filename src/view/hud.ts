// The screen HUD: the top bar (troop counts, the time left on the map's clock, the tug bar of tiles
// held: hudTop.ts draws it in this HUD's slots) and the bottom panel (the gold pill, the current
// quest, the online status line). One thing is loud in each bar -- the time left, and what there is
// to spend; everything else is said quietly, in a darker material (D79). The bar backgrounds and the
// badges are redrawn on resize; the fills each frame; texts restyle only when they change. Numbers
// (counts, the clock, gold) are picture numbers (digits.ts), words are Texts.

import { Container, type Text } from 'pixi.js';
import { T } from '../app/i18n';
import { questOf } from '../sim/economy';
import { TICK_RATE } from '../sim/fixed';
import { Marks } from './bodies';
import type { Camera } from './camera';
import { Num, snapPx } from './digits';
import type { Frame, Juice } from './frame';
import { TopBar } from './hudTop';
import { fitWidth, grad, label, liveGraphics, setLabel, type LabelOpts, type Pen } from './pen';
import { CHROME, COL, UI } from './viewConst';

export interface Status {
  text: string;
  color?: string;
}

/** A picture number's height over the font size of the label it replaced (its outline is part of it). */
const NUM_K = 1.1;
/** A frame's width round its slot, px. */
const BEZEL = 3;
/** The thick dark line along a rail's board-facing edge, px, and the shadow it throws on the board. */
const RAIL_LINE = 3, RAIL_SHADOW = 9;
/** The quest sign: the gold's slot material, but see-through, as it is the quieter of the two. */
const QUEST_BACK = [[0, 'rgba(16,9,3,0.72)'], [1, 'rgba(46,27,11,0.6)']] as const;
/** The quest's progress, green like the moment it is finished, lit from above. */
const QUEST_FILL = [[0, '#7ee39a'], [0.45, '#35a35c'], [1, '#1d6435']] as const;

/** A raised frame round a slot of x, y, w, h: its drop below, a thick dark outline, the polished
 *  gold-brown face lit from above and a gloss on its top half (viewConst.ts CHROME). */
function bezel(p: Pen, x: number, y: number, w: number, h: number, r: number): void {
  const X = x - BEZEL, Y = y - BEZEL, W = w + 2 * BEZEL, H = h + 2 * BEZEL, R = r + BEZEL;
  p.rrect(X, Y + 2.5, W, H, R, 'rgba(10,5,2,0.55)');
  p.rrect(X, Y, W, H, R, grad(CHROME.frame), CHROME.line, 2);
  p.rrect(X + 2, Y + 1.5, W - 4, H * 0.42, Math.min(R, H * 0.21), grad(CHROME.gloss));
}
export class Hud {
  readonly root = new Container();
  private back = liveGraphics();
  private top = new TopBar();
  private dyn = liveGraphics();
  private texts = new Map<string, Text>();
  private nums = new Map<string, Num>();
  private W = 0;
  private H = 0;
  status: Status | null = null;

  constructor(private juice: Juice) {
    this.root.addChild(this.back.g, this.top.root, this.dyn.g);
  }

  /** A text slot by name, created on first use. */
  text(key: string, s: string, x: number, y: number, o: LabelOpts, show = true): Text {
    let t = this.texts.get(key);
    if (!t) {
      t = label(s, o);
      this.texts.set(key, t);
      this.root.addChild(t);
    }
    t.visible = show;
    if (show) {
      setLabel(t, s, o);
      t.position.set(x, y);
    }
    return t;
  }
  /** A number slot by name: a picture number (digits.ts), sized like a label of the same size. */
  num(key: string, s: string, x: number, y: number, o: LabelOpts, show = true): Num {
    let n = this.nums.get(key);
    if (!n) {
      n = new Num();
      this.nums.set(key, n);
      this.root.addChild(n);
    }
    n.visible = show;
    if (show) {
      n.set(s, { h: o.size * NUM_K, tint: o.color, align: o.align });
      // on a whole device pixel, so the glyphs land texel for texel (digits.ts)
      n.position.set(snapPx(x), snapPx(y));
    }
    return n;
  }
  private hide(key: string): void {
    const n = this.nums.get(key);
    if (n) n.visible = false;
    const t = this.texts.get(key);
    if (t) t.visible = false;
  }

  private layout(cam: Camera): void {
    const W = cam.W, H = cam.H;
    this.W = W;
    this.H = H;
    const p = this.back.p.clear();
    this.rail(p, 0, cam.hudTop, W, 1);
    this.rail(p, H - cam.hudBot, cam.hudBot, W, -1);
  }
  /** One of the two rails: a walnut bar across the screen, smooth and lit from above, with a thick
   *  dark line along the edge the board is on (`dir` 1 = the board is below it), a lit lip inside
   *  that line, and its shadow falling soft on the board past it. Redrawn only on resize. */
  private rail(p: Pen, y: number, h: number, W: number, dir: 1 | -1): void {
    p.rect(0, y, W, h, grad(CHROME.rail));
    const edge = dir > 0 ? y + h : y;
    p.rect(0, dir > 0 ? edge - RAIL_LINE : edge, W, RAIL_LINE, CHROME.line);
    p.rect(0, dir > 0 ? edge - RAIL_LINE - 1.5 : edge + RAIL_LINE, W, 1.5, UI.lip);
    // the rail stands over the board, so it throws a shadow on it
    p.rect(0, dir > 0 ? edge : edge - RAIL_SHADOW, W, RAIL_SHADOW, grad(dir > 0 ? CHROME.shadowDown : CHROME.shadowUp));
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam, J = this.juice;
    const me = f.local;
    if (cam.W !== this.W || cam.H !== this.H) this.layout(cam);
    const W = cam.W, H = cam.H;
    this.top.draw(f, this);
    // one pen for everything else redrawn each frame, cleared once here (the gold pill, the quest sign)
    const p = this.dyn.p.clear();
    const Tme = eng.team[me]!;

    // the gold pill
    const bt = H - cam.hudBot;
    const gy = bt + cam.hudBot / 2;
    // the gold is the one thing the player spends, so it keeps its size while the bar round it
    // shrinks (camera.ts). Held inside the bar: the pill plus its frame may not hang off the
    // bottom of a squeezed one (a portal's preview panel).
    const gfs = Math.max(14, Math.min(cam.hudBot * 0.4, (cam.hudBot / 2 - BEZEL - 1) / 0.75));
    const gold = Tme.gold;
    const gw = gfs * 4.2;
    if (J.lastGold !== null && gold < J.lastGold) J.goldPop = Math.min(J.goldPop, -0.5);
    J.lastGold = gold;
    const gx = W / 2 - gw / 2 + (J.goldShake > 0 ? Math.sin(J.goldShake * 60) * J.goldShake * 22 : 0);
    J.goldAt = { x: W / 2 - gw / 2 + gfs * 0.8, y: gy };
    const gh = gfs * 1.5;
    bezel(p, gx, gy - gfs * 0.75, gw, gh, gfs * 0.75);
    p.rrect(gx, gy - gfs * 0.75, gw, gh, gfs * 0.75, grad(CHROME.slot), (f.ui.goldFlash ?? 0) > 0 ? '#f87171' : CHROME.line, (f.ui.goldFlash ?? 0) > 0 ? 3 : 1.5);
    const pk = J.goldPop > 0 ? 1 + 0.35 * J.goldPop : J.goldPop < 0 ? 1 + 0.15 * J.goldPop : 1;
    new Marks(p).coin(gx + gfs * 0.8, gy, gfs * 0.52 * pk);
    const gt = this.num('gold', String(gold), gx + gfs * 1.55, gy + 1, { size: gfs, color: J.goldShake > 0 ? COL.hurt : COL.coin, weight: 900, align: 'left' });
    gt.scale.set(pk);

    // The quest, left of the pill. It wore the same light wooden frame as the gold, so the bar held
    // two equally loud slots for two very unequal things: what you spend and what you may do next.
    // It is dark leather now, the lobby's own corner material (index.html .tok), and keeps the
    // green flash for the moment it is finished.
    const qp = questOf(eng, me);
    const qx = 8, qw = Math.min(W / 2 - gw / 2 - qx - 8 - BEZEL, 240);
    if (qw > 90) {
      // the sign stays inside the bar: its frame's drop hung off the bottom of the screen on every
      // phone held sideways, and by more on a preview panel
      const qfs = Math.min(Math.max(11, Math.min(15, qw / 15)), (cam.hudBot / 2 - 2.5) / 1.9);
      const flash = eng.tick - Tme.questT < TICK_RATE * 1.2;
      p.rrect(qx, gy - qfs * 1.9, qw, qfs * 3.8, 10, flash ? 'rgba(34,140,60,0.92)' : grad(QUEST_BACK), CHROME.line, 1.5);
      const pbw = qw - 20 - qfs * 3.5, pbh = qfs * 0.8, pby = gy + qfs * 0.35;
      p.rrect(qx + 10, pby, pbw, pbh, pbh / 2, 'rgba(18,10,3,0.6)', CHROME.line, 1);
      const pfw = Math.max(pbh, (pbw * qp.prog) / qp.q.need);
      p.rrect(qx + 10, pby, pfw, pbh, pbh / 2, grad(QUEST_FILL));
      p.rrect(qx + 10 + pbh * 0.3, pby + 1, Math.max(0, pfw - pbh * 0.6), pbh * 0.38, pbh * 0.19, grad(CHROME.gloss));
      new Marks(p).coin(qx + qw - qfs * 2.6, gy + qfs * 0.75, qfs * 0.45);
      // a long quest (Russian, on a phone held upright) shrinks to its box instead of running under the gold pill
      fitWidth(this.text('quest', T('quest_' + qp.q.id, { n: qp.q.need }), qx + 10, gy - qfs * 0.75, { size: qfs, color: '#ffffff', weight: 800, align: 'left' }), qw - 16);
      this.num('qprog', `${qp.prog}/${qp.q.need}`, qx + 10 + pbw / 2, gy + qfs * 0.77, { size: Math.max(12, qfs * 0.7), color: '#fff', weight: 800, stroke: 'rgba(0,0,0,0.45)' });
      this.num('qreward', String(qp.q.reward), qx + qw - qfs * 2.0, gy + qfs * 0.78, { size: Math.max(12, qfs * 0.85), color: COL.coin, weight: 900, align: 'left' });
    } else {
      this.hide('quest');
      this.hide('qprog');
      this.hide('qreward');
    }
    // online status, just above the bottom panel on the right
    if (this.status) {
      const sfs = Math.max(11, Math.min(14, W / 40));
      this.text('status', this.status.text, W - 10, bt - sfs * 0.9, { size: sfs, color: this.status.color || UI.dim, weight: 800, stroke: 'rgba(0,0,0,0.5)', align: 'right' });
    } else this.hide('status');
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
