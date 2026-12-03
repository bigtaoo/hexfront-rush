// The screen HUD: the top bar (troop counts, the time left on the map's clock, the tug bar of tiles
// held: hudTop.ts draws it in this HUD's slots) and the bottom panel (the gold pill, the current
// quest, the status line above it). One thing is loud in each bar -- the time left, and what there
// is to spend; everything else is said quietly, in a darker material (D79). The bar backgrounds and
// the badges are redrawn on resize; the fills each frame; texts restyle only when they change.
// Numbers (counts, the clock, gold) are picture numbers (digits.ts), words are Texts.
//
// THE BOTTOM BAR MOVES IN TIME AND EASES (ui-fix B, hudFx.ts): the gold counts its way to a new
// value in a quarter second, the quest's bar fills smoothly and its count pops, the chest count in
// the status line pops, and the quest's green light and the gold's red rim fade out instead of
// switching off. With reduced motion on (motion.ts) the numbers land at once and nothing pops or
// shakes; the fades and the colours stay, since they are what says something happened.

import { Container, Graphics, type Text } from 'pixi.js';
import { T } from '../app/i18n';
import { TICK_RATE } from '../sim/fixed';
import type { Engine } from '../sim/engine';
import type { QuestKind } from '../sim/rules';
import { Marks } from './bodies';
import { goldShakePx } from './alerts';
import { BOTTOM_BTNS_W, BtnRow } from './btnRow';
import type { Camera } from './camera';
import { Num, snapPx } from './digits';
import type { Frame, Juice } from './frame';
import { glide, goldRim, popScale, questFlash } from './hudFx';
import { TopBar } from './hudTop';
import { Roll, ROLL_S } from './roll';
import { motion } from './motion';
import { hudGlyph, type HudGlyph } from './stamp';
import { fitAtLeast, fitWidth, grad, HUD_MIN_PX, label, liveGraphics, setLabel, type LabelOpts, type Pen } from './pen';
import { CHROME, COL, UI } from './viewConst';

export interface Status {
  text: string;
  color?: string;
  /** 'good': the line is good news (the chests' star won), drawn in the page's leaf green. */
  tone?: 'good';
  /** The count in the line that pops when it changes (the chests taken). Left out, a line starting
   *  with the star has its first "a/b" read as one. */
  count?: number;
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
/** The gold's biggest pop (overlays.ts sets goldPop to 1 when coins land): the pill is as wide as
 *  the number at this scale, so a pop never runs the digits over its frame. */
export const GOLD_POP_MAX = 1.35;
/** The status line's backing: dark enough that every colour the line comes in reads at 4.5:1 or
 *  better over any board (the lightest board under it is the snow, about #e8eef2). */
export const STATUS_PLATE = 'rgba(20,11,4,0.86)';
/** How long the quest's bar takes to fill to a new count, s. */
const QUEST_ROLL_S = 0.35;
/** The quest kinds' marks (offers.ts). */
const QUEST_GLYPH: Record<QuestKind, HudGlyph> = { mine: 'mine', barracks: 'helm', tower: 'tower', tiles: 'tile' };

/** The colour a status line is drawn in. goalTrack (campaignUi.ts) still says "good" by handing
 *  over COL.rebate's pale green; that is mapped to the leaf green too until it passes tone. */
export function statusColor(s: Status): string {
  return s.tone === 'good' || s.color === COL.rebate ? COL.leaf : s.color || UI.dim;
}
/** The count a status line pops on. */
export function statusCount(s: Status): number | null {
  if (s.count !== undefined) return s.count;
  const m = s.text.startsWith('★') ? /(\d+)\s*\/\s*\d+/.exec(s.text) : null;
  return m ? Number(m[1]) : null;
}

/** The gold pill's slot width for a number `numW` wide at font size `gfs`: the coin, the number at
 *  its biggest pop and a margin. */
export const goldSlotW = (gfs: number, numW: number): number => gfs * 1.55 + numW * GOLD_POP_MAX + gfs * 0.5;
export { BOTTOM_BTNS_W };
/** The gold pill's left edge on a screen `W` wide: centred, unless its frame would then touch the
 *  round buttons `btns` px in from the right (btnRow.ts: a 360 px phone with three digits, any
 *  phone with four, a replay's speed button), then just left of them. */
export const goldSlotX = (W: number, gw: number, btns = BOTTOM_BTNS_W): number =>
  Math.max(8, Math.min(W / 2 - gw / 2, W - btns - 4 - BEZEL - gw));
/** How far a refused buy may shake the pill at `gx` either way: the air left between its frame and
 *  the quest sign ending at `qRight` (-Infinity when it is hidden; the screen's edge then) and
 *  between its frame and the buttons, 1 px of each kept. It shook 9 px into both on a 360 px phone. */
export const shakeRoom = (W: number, gx: number, gw: number, qRight: number, btns = BOTTOM_BTNS_W): number =>
  Math.max(0, Math.min(gx - BEZEL - Math.max(0, qRight) - 1, W - btns - 1 - (gx + gw + BEZEL)));

export class Hud {
  readonly root = new Container();
  private back = liveGraphics();
  private top = new TopBar();
  private dyn = liveGraphics();
  /** Its context is swapped for the quest's shared glyph (stamp.ts) on its first draw, so it starts
   *  on that shared one too, not on a private one left behind. */
  private qIcon = new Graphics(hudGlyph('tile'));
  private btns = new BtnRow();
  private texts = new Map<string, Text>();
  private nums = new Map<string, Num>();
  private W = 0;
  private H = 0;
  status: Status | null = null;
  /** The match the moving parts below were last drawn for: a new one starts them where they are. */
  private eng: Engine | null = null;
  private gold = new Roll(ROLL_S);
  /** The pill's slot width as drawn: it grows at once, and narrows smoothly. */
  private gw = 0;
  /** Three digits' width, the least the pill makes room for, by font size. */
  private probe = new Num();
  private qFill = new Roll(QUEST_ROLL_S);
  private qIdx = -1;
  private qLast = 0;
  private qAge = Infinity;
  private sLast: number | null = null;
  private sAge = Infinity;

  /** A raised frame round a slot of x, y, w, h: its drop below, a thick dark outline, the polished
   *  gold-brown face lit from above and a gloss on its top half (viewConst.ts CHROME). */
  private bezel(p: Pen, x: number, y: number, w: number, h: number, r: number): void {
    const X = x - BEZEL, Y = y - BEZEL, W = w + 2 * BEZEL, H = h + 2 * BEZEL, R = r + BEZEL;
    p.rrect(X, Y + 2.5, W, H, R, 'rgba(10,5,2,0.55)');
    p.rrect(X, Y, W, H, R, grad(CHROME.frame), CHROME.line, 2);
    p.rrect(X + 2, Y + 1.5, W - 4, H * 0.42, Math.min(R, H * 0.21), grad(CHROME.gloss));
  }

  constructor(private juice: Juice) {
    this.root.addChild(this.back.g, this.top.root, this.dyn.g, this.qIcon);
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
    const eng = f.eng, cam = f.cam, J = this.juice, dt = f.dt;
    const me = f.local;
    if (cam.W !== this.W || cam.H !== this.H) this.layout(cam);
    const W = cam.W, H = cam.H;
    this.top.draw(f, this);
    const calm = motion.reduce();
    const fresh = eng !== this.eng;
    if (fresh) {
      this.eng = eng;
      this.qIdx = -1;
      this.qAge = this.sAge = Infinity;
      this.sLast = null;
    }
    // one pen for everything else redrawn each frame, cleared once here (the gold pill, the quest sign)
    const p = this.dyn.p.clear();
    const Tme = eng.team[me]!;

    // ---- the gold pill
    const bt = H - cam.hudBot;
    const gy = bt + cam.hudBot / 2;
    // the gold is the one thing the player spends, so it keeps its size while the bar round it
    // shrinks (camera.ts). Held inside the bar: the pill plus its frame may not hang off the
    // bottom of a squeezed one (a portal's preview panel).
    const gfs = Math.max(14, Math.min(cam.hudBot * 0.4, (cam.hudBot / 2 - BEZEL - 1) / 0.75));
    const gold = Tme.gold;
    if (J.lastGold !== null && gold < J.lastGold) J.goldPop = Math.min(J.goldPop, -0.5);
    J.lastGold = gold;
    this.gold.set(gold, fresh || calm);
    const shown = Math.round(this.gold.tick(dt));
    const pk = calm ? 1 : J.goldPop > 0 ? 1 + 0.35 * J.goldPop : J.goldPop < 0 ? 1 + 0.15 * J.goldPop : 1;
    const gt = this.num('gold', String(shown), 0, gy + 1, { size: gfs, color: J.goldShake > 0 ? COL.hurt : COL.coin, weight: 900, align: 'left' });
    gt.scale.set(pk);
    // the pill is as wide as the number at its biggest pop, never narrower than three digits, so
    // neither a pop nor a fourth digit runs it over the frame (it used to be a fixed 4.2 font sizes)
    this.probe.set('000', { h: gfs * NUM_K });
    const need = goldSlotW(gfs, Math.max(gt.numW, this.probe.numW));
    this.gw = fresh || calm || this.gw <= 0 ? need : Math.max(need, glide(this.gw, need, dt, 10));
    const gw = this.gw;
    const btns = this.btns.reserve(dt, W, H);
    const gx0 = goldSlotX(W, gw, btns);
    // the quest first: the shake below keeps clear of where it ends
    const qRight = this.quest(f, p, gy, gx0);
    const room = shakeRoom(W, gx0, gw, qRight, btns);
    const shake = Math.max(-room, Math.min(room, goldShakePx(J.goldShake)));
    const gx = gx0 + shake;
    J.goldAt = { x: gx0 + gfs * 0.8, y: gy };
    const gh = gfs * 1.5;
    J.goldPill = { x: gx, y: gy - gfs * 0.75, w: gw, h: gh, fs: gfs };
    this.bezel(p, gx, gy - gfs * 0.75, gw, gh, gfs * 0.75);
    p.rrect(gx, gy - gfs * 0.75, gw, gh, gfs * 0.75, grad(CHROME.slot), CHROME.line, 1.5);
    // a refused buy: a red rim that fades out with ui.goldFlash
    const rim = goldRim(f.ui.goldFlash ?? 0);
    if (rim > 0.01) {
      p.a = rim;
      p.rrect(gx, gy - gfs * 0.75, gw, gh, gfs * 0.75, null, '#f87171', 3);
      p.a = 1;
    }
    new Marks(p).coin(gx + gfs * 0.8, gy, gfs * 0.52 * pk);
    gt.position.set(snapPx(gx + gfs * 1.55), snapPx(gy + 1));

    this.statusLine(p, W, bt, cam.hudBot, dt, calm);
  }

  /** The quest, left of the pill. It wore the same light wooden frame as the gold, so the bar held
   *  two equally loud slots for two very unequal things: what you spend and what you may do next.
   *  It is dark leather now, the lobby's own corner material (index.html .tok), and lights green
   *  for the moment it is finished. */
  /** Draws it and returns where its sign ends on the right (-Infinity when there is no room for it). */
  private quest(f: Frame, p: Pen, gy: number, gx: number): number {
    const eng = f.eng, cam = f.cam, me = f.local, Tme = eng.team[me]!, dt = f.dt;
    const calm = motion.reduce();
    const qp = eng.economy.questOf(me);
    const qx = 8, qw = Math.min(gx - qx - 8 - BEZEL, Math.max(240, cam.hudBot * 4.2));
    if (!(qw > 80)) {
      for (const k of ['quest', 'qprog', 'qreward']) this.hide(k);
      this.qIcon.visible = false;
      return -Infinity;
    }
    // the sign stays inside the bar: its frame's drop hung off the bottom of the screen on every
    // phone held sideways, and by more on a preview panel; and its words are never under 12 px
    // where the bar has room for that (360 x 640 and up), on a landscape screen they grow with it
    const qfs = Math.min(Math.max(HUD_MIN_PX, Math.min(cam.hudBot * 0.24, qw / 15)), (cam.hudBot / 2 - 2.5) / 1.9);
    // a new quest starts its bar where it is; a count going up fills to it and pops the number
    const ratio = Math.min(1, qp.prog / qp.q.need);
    const newQ = Tme.questIdx !== this.qIdx;
    if (!newQ && qp.prog > this.qLast) this.qAge = 0;
    this.qIdx = Tme.questIdx;
    this.qLast = qp.prog;
    this.qFill.set(ratio, newQ || calm || ratio < this.qFill.target);
    const fill = this.qFill.tick(dt);
    this.qAge += Math.max(0, dt);
    // the moment it is finished: the sign lights green and fades back over QUEST_FLASH_S
    const age = Math.max(0, eng.tick - Tme.questT - 1 + f.alpha) / TICK_RATE;
    const flash = Tme.questT > 0 ? questFlash(age) : 0;
    const qh = qfs * 3.8;
    p.rrect(qx, gy - qfs * 1.9, qw, qh, 10, grad(QUEST_BACK), CHROME.line, 1.5);
    if (flash > 0.01) {
      p.a = flash;
      p.rrect(qx, gy - qfs * 1.9, qw, qh, 10, 'rgba(34,140,60,0.92)');
      p.a = 1;
    }
    const pbw = qw - 20 - qfs * 3.5, pbh = qfs * 0.8, pby = gy + qfs * 0.35;
    p.rrect(qx + 10, pby, pbw, pbh, pbh / 2, 'rgba(18,10,3,0.6)', CHROME.line, 1);
    // nothing done yet is an empty bar: the round nub a bar's fill never went under read as a
    // stray green light beside the 0
    if (pbw * fill > 0.5) {
      const pfw = Math.max(pbh, pbw * fill);
      p.rrect(qx + 10, pby, pfw, pbh, pbh / 2, grad(QUEST_FILL));
      p.rrect(qx + 10 + pbh * 0.3, pby + 1, Math.max(0, pfw - pbh * 0.6), pbh * 0.38, pbh * 0.19, grad(CHROME.gloss));
    }
    new Marks(p).coin(qx + qw - qfs * 2.6, gy + qfs * 0.75, qfs * 0.45);
    // what to build, as a mark and then in words
    const ty = gy - qfs * 0.75, ik = qfs * 1.25;
    this.qIcon.visible = true;
    this.qIcon.context = hudGlyph(QUEST_GLYPH[qp.q.kind]);
    this.qIcon.scale.set(ik);
    this.qIcon.position.set(qx + 10 + ik * 0.45, ty + ik * 0.06);
    const tx = qx + 10 + ik * 0.95, room = qw - (tx - qx) - 6;
    // A quest too long for its sign at 12 px (Russian, on a phone held upright) says the short
    // form, the thing to build alone (the mark and the count below say the rest); only on a sign
    // smaller than 12 px could hold anything does it shrink. It used to shrink to 5 px.
    const o: LabelOpts = { size: qfs, color: '#ffffff', weight: 800, align: 'left' };
    let t = this.text('quest', T('quest_' + qp.q.id, { n: qp.q.need }), tx, ty, o);
    if (!fitAtLeast(t, room)) {
      t = this.text('quest', T('questS_' + qp.q.id), tx, ty, o);
      if (!fitAtLeast(t, room)) fitWidth(t, Math.max(1, room));
    }
    const pop = calm ? 1 : popScale(this.qAge, 0.25);
    this.num('qprog', `${qp.prog}/${qp.q.need}`, qx + 10 + pbw / 2, gy + qfs * 0.77, { size: Math.max(HUD_MIN_PX, qfs * 0.7), color: '#fff', weight: 800, stroke: 'rgba(0,0,0,0.45)' }).scale.set(pop);
    this.num('qreward', String(qp.q.reward), qx + qw - qfs * 2.0, gy + qfs * 0.78, { size: Math.max(HUD_MIN_PX, qfs * 0.85), color: COL.coin, weight: 900, align: 'left' });
    return qx + qw;
  }

  /** The status line, just above the bottom panel on the right (online: the link; a stage: the
   *  chests toward its second star and the par). It sat straight on the board in pale text and
   *  was lost over snow and sand; it is on a dark plate now. */
  private statusLine(p: Pen, W: number, bt: number, hudBot: number, dt: number, calm: boolean): void {
    const st = this.status;
    if (!st) {
      this.hide('status');
      this.sLast = null;
      return;
    }
    const n = statusCount(st);
    if (n !== null && this.sLast !== null && n !== this.sLast) this.sAge = 0;
    this.sLast = n;
    this.sAge += Math.max(0, dt);
    const sfs = Math.max(HUD_MIN_PX, Math.min(W / 40, hudBot * 0.21));
    const padX = sfs * 0.6, ph = sfs * 1.7, x1 = W - 8, y = bt - 6 - ph / 2;
    const t = this.text('status', st.text, x1 - padX, y, { size: sfs, color: statusColor(st), weight: 800, align: 'right' });
    t.scale.set(1);
    fitWidth(t, W - 16 - 2 * padX);
    const w = t.width + 2 * padX;
    p.rrect(x1 - w, y - ph / 2, w, ph, ph / 2, STATUS_PLATE, 'rgba(243,214,164,0.35)', 1);
    if (!calm) t.scale.set(t.scale.x * popScale(this.sAge, 0.22));
  }

  destroy(): void {
    this.probe.destroy({ children: true });
    this.root.destroy({ children: true });
  }
}
