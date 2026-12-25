// The screen HUD: the top bar (troop counts, the time left on the map's clock, the tug bar of tiles
// held: hudTop.ts draws it in this HUD's slots) and the bottom panel (the gold pill, the current
// quest, the status line above it). One thing is loud in each bar -- the time left, and what there
// is to spend; everything else is said quietly, in a darker material (D79). The bar backgrounds and
// the badges are redrawn on resize; the fills when what they show changes (drawSig.ts); texts
// restyle only when they change.
// Numbers (counts, the clock, gold) are picture numbers (digits.ts), words are Texts.
//
// THE BOTTOM BAR MOVES IN TIME AND EASES (ui-fix B, hudFx.ts): the gold counts its way to a new
// value in a quarter second, the quest's bar fills smoothly and its count pops, the chest count in
// the status line pops, and the quest's green light and the gold's red rim fade out instead of
// switching off. With reduced motion on (motion.ts) the numbers land at once and nothing pops or
// shakes; the fades and the colours stay, since they are what says something happened.

import { Container, Graphics, type Text } from 'pixi.js';
import { T } from '../shared/i18n';
import { TICK_RATE } from '../sim/fixed';
import type { Engine } from '../sim/engine';
import type { QuestKind } from '../sim/rules';
import { Marks } from './bodies';
import { goldShakePx } from './alerts';
import { GiltCorners } from './giltCorners';
import { BOTTOM_BTNS_W, BtnRow } from './btnRow';
import type { Camera } from './camera';
import { Num, snapPx } from './digits';
import { digitSheet } from './digitSheet';
import { DrawSig } from './drawSig';
import type { Frame, Juice } from './frame';
import { glide, goldRim, popScale, questFlash, topLayout } from './hudFx';
import { TopBar } from './hudTop';
import { RailWood } from './hudRail';
import { StatusPlate, type Status } from './hudStatus';
import { Roll, ROLL_S } from './roll';
import { motion } from './motion';
import { hudGlyph, type HudGlyph } from './stamp';
import { fitAtLeast, fitWidth, grad, HUD_MIN_PX, label, liveGraphics, Pen, setLabel, type LabelOpts } from './pen';
import { CHROME, COL } from './viewConst';

/** A picture number's height over the font size of the label it replaced (its outline is part of it). */
const NUM_K = 1.1;
/** A frame's width round its slot, px. */
const BEZEL = 3;
/** The quest sign: the gold's slot material, but see-through, as it is the quieter of the two. */
const QUEST_BACK = [[0, 'rgba(16,9,3,0.72)'], [1, 'rgba(46,27,11,0.6)']] as const;
/** The quest's progress, green like the moment it is finished, lit from above. */
const QUEST_FILL = [[0, '#7ee39a'], [0.45, '#35a35c'], [1, '#1d6435']] as const;
/** The gold's biggest pop (overlays.ts sets goldPop to 1 when coins land): the pill is as wide as
 *  the number at this scale, so a pop never runs the digits over its frame. */
export const GOLD_POP_MAX = 1.35;
/** The quest sign's corner brackets' largest size, px. */
const QUEST_GILT_MAX = 18;
/** How long the quest's bar takes to fill to a new count, s. */
const QUEST_ROLL_S = 0.35;
/** The quest kinds' marks (offers.ts). */
const QUEST_GLYPH: Record<QuestKind, HudGlyph> = { mine: 'mine', barracks: 'helm', tower: 'tower', tiles: 'tile' };

/** The gold pill's slot width for a number `numW` wide at font size `gfs`: the coin, the number at
 *  its biggest pop and a margin. */
export const goldSlotW = (gfs: number, numW: number): number => gfs * 1.55 + numW * GOLD_POP_MAX + gfs * 0.5;
/** The least width the quest sign keeps beside the gold, px, and the smallest the gold's font goes
 *  to leave it that. */
export const QUEST_ROOM = 100;
const GOLD_MIN_FS = 22;
/** The width the quest sign must keep whatever it costs the gold (it hides under 80, hud.ts quest),
 *  and the font size the gold never goes under even for that. */
const QUEST_KEEP = 82;
const GOLD_LEAST_FS = 16;
/** The gold's font size on a screen `W` wide whose round buttons take `btns` px: its own `gfs`,
 *  unless the pill for the digits it makes room for (`k`: their width per font px) would then leave
 *  the quest sign under QUEST_ROOM. On a phone held upright the buttons push the pill left into the
 *  quest's room: on a 390 px one the sign had 77 px, under the 80 it shows from, and came and went
 *  with a few px of the pill. The gold gives up a little of its size there, not under GOLD_MIN_FS;
 *  with four digits on a 360 or 375 px phone even that hid the sign, so below GOLD_MIN_FS it goes
 *  as far as keeps the sign showing (QUEST_KEEP) when GOLD_LEAST_FS or more does that; where even
 *  that would not save the sign it stays at GOLD_MIN_FS. */
export const goldFs = (W: number, btns: number, gfs: number, k: number): number => {
  const fit = (room: number): number => {
    const q = 8 + room + 8 + BEZEL;
    return Math.min(W - 2 * q, W - btns - 4 - BEZEL - q) / (2.05 + GOLD_POP_MAX * k);
  };
  const keep = fit(QUEST_KEEP);
  return Math.min(gfs, Math.max(fit(QUEST_ROOM), keep >= GOLD_LEAST_FS ? Math.min(GOLD_MIN_FS, keep) : GOLD_MIN_FS));
};
export { BOTTOM_BTNS_W };
export { STATUS_PLATE, statusColor, statusCount, type Status } from './hudStatus';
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
  private rails = new RailWood();
  private top = new TopBar();
  /** The quest sign and the gold pill, each redrawn only when what it is drawn from changes
   *  (drawSig.ts): one pen cleared every frame rebuilt both every frame while they stood still. */
  private questG = liveGraphics();
  private goldG = liveGraphics();
  /** The quest sign in a render group of its own (D191): its bar is redrawn on every frame it
   *  fills, and a Graphics redrawn makes Pixi rebuild the draw list of its whole render group --
   *  here the sign alone, not the whole HUD. */
  private questGroup = new Container({ isRenderGroup: true });
  private questSig = new DrawSig();
  private goldSig = new DrawSig();
  private questMarks = new Marks(this.questG.p);
  /** The pill's coin, a unit coin drawn once (D189): it pops with every gold gained, and redrawing
   *  the pill round it each time rebuilt its whole outline; now the coin is only scaled. */
  private goldCoin = new Graphics(Pen.shared('hudCoin', (p) => new Marks(p).coin(0, 0, 1)));
  /** Its context is swapped for the quest's shared glyph (stamp.ts) on its first draw, so it starts
   *  on that shared one too, not on a private one left behind. */
  private qIcon = new Graphics(hudGlyph('tile'));
  private btns = new BtnRow();
  /** The quest sign's gilt corner brackets (the menu cards' dressing). */
  private gilt = new GiltCorners();
  private texts = new Map<string, Text>();
  private nums = new Map<string, Num>();
  private W = 0;
  private H = 0;
  /** The board lay down when the rails were last laid out (camera.ts `turned`). */
  private turned = false;
  status: Status | null = null;
  /** The match the moving parts below were last drawn for: a new one starts them where they are. */
  private eng: Engine | null = null;
  private gold = new Roll(ROLL_S);
  /** The pill's slot width as drawn: it grows at once, and narrows smoothly. */
  private gw = 0;
  /** The width of the digits the pill makes room for (goldDigits zeros), by font size. */
  private probe = new Num();
  /** How many digits the pill makes room for: three, or the most the gold has had this match. It
   *  never goes back down within a match, so gold going back and forth across 1000 does not move
   *  the pill, the gold's size or the quest sign each time. */
  private goldDigits = 3;
  /** The gold's font size as goldSize last worked it out, and what for. */
  private gs = 0;
  private gsKey = '';
  private qFill = new Roll(QUEST_ROLL_S);
  private qIdx = -1;
  private qLast = 0;
  private qAge = Infinity;
  /** The status line's plate (hudStatus.ts). */
  private plate = new StatusPlate();

  /** A raised frame round a slot of x, y, w, h: its drop below, a thick dark outline, the polished
   *  gold-brown face lit from above and a gloss on its top half (viewConst.ts CHROME). */
  private bezel(p: Pen, x: number, y: number, w: number, h: number, r: number): void {
    const X = x - BEZEL, Y = y - BEZEL, W = w + 2 * BEZEL, H = h + 2 * BEZEL, R = r + BEZEL;
    p.rrect(X, Y + 2.5, W, H, R, 'rgba(10,5,2,0.55)');
    p.rrect(X, Y, W, H, R, grad(CHROME.frame), CHROME.line, 2);
    p.rrect(X + 2, Y + 1.5, W - 4, H * 0.42, Math.min(R, H * 0.21), grad(CHROME.gloss));
  }

  constructor(private juice: Juice) {
    this.questGroup.addChild(this.questG.g);
    this.root.addChild(...this.rails.parts, this.top.root, this.questGroup, this.goldG.g, this.goldCoin, this.qIcon, this.gilt.root, this.plate.root);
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

  /** The gold's font size (goldFs) for a pill holding `digits` digits, from their width measured at
   *  the size it would take: the digits snap to their sheet's sizes (digits.ts), so their width per
   *  font px is not one number, and measured at the full size it left a 390 px phone's quest 89 px,
   *  not 100. Stepping down from the full size by goldFs overshot (a 360 px phone's four digits went
   *  to 17 px where 19 fitted), so it is the biggest size found by halving that fits as measured. */
  private goldSize(W: number, btns: number, gfs0: number, digits: number): number {
    // the buttons are measured in fractions of a px: a hair's change is not a new size
    const key = `${W} ${Math.round(btns)} ${gfs0} ${digits} ${digitSheet.density}`;
    if (key === this.gsKey) return this.gs;
    const zeros = '0'.repeat(digits);
    const fits = (f: number): boolean => {
      this.probe.set(zeros, { h: f * NUM_K });
      return goldFs(W, btns, gfs0, this.probe.numW / f) >= f - 0.01;
    };
    let lo = Math.min(gfs0, GOLD_LEAST_FS), hi = gfs0;
    if (fits(hi)) lo = hi;
    else for (let i = 0; i < 10 && hi - lo > 0.05; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    this.gsKey = key;
    return (this.gs = lo);
  }

  /** The rails: across the screen, or on a board lying down (D187) a tab behind the top bar's
   *  parts and nothing under the bottom one's, so the board shows round them. */
  private layout(cam: Camera): void {
    this.W = cam.W;
    this.H = cam.H;
    this.turned = cam.turned;
    this.rails.layout(cam.W, cam.H, cam.hudTop, cam.hudBot, cam.turned ? topLayout(cam.W, cam.hudTop, true) : null);
  }

  draw(f: Frame): void {
    const eng = f.eng, cam = f.cam, J = this.juice, dt = f.dt;
    const me = f.local;
    if (cam.W !== this.W || cam.H !== this.H || cam.turned !== this.turned) this.layout(cam);
    const W = cam.W, H = cam.H;
    this.top.draw(f, this, J.cardUp);
    const calm = motion.reduce();
    const fresh = eng !== this.eng;
    if (fresh) {
      this.eng = eng;
      this.qIdx = -1;
      this.qAge = Infinity;
      this.plate.reset();
      this.goldDigits = 3;
    }
    const Tme = eng.team[me]!;

    // ---- the gold pill
    const bt = H - cam.hudBot;
    const gy = bt + cam.hudBot / 2;
    // the gold is the one thing the player spends, so it keeps its size while the bar round it
    // shrinks (camera.ts). Held inside the bar: the pill plus its frame may not hang off the
    // bottom of a squeezed one (a portal's preview panel). Only on a phone held upright does it
    // give a little, so the quest keeps its sign beside it (goldFs).
    const btns = this.btns.reserve(dt, W, H);
    const gold = Tme.gold;
    this.goldDigits = Math.max(this.goldDigits, String(Math.max(0, Math.round(gold))).length);
    const gfs0 = Math.max(14, Math.min(cam.hudBot * 0.4, (cam.hudBot / 2 - BEZEL - 1) / 0.75));
    const gfs = this.goldSize(W, btns, gfs0, this.goldDigits);
    if (J.lastGold !== null && gold < J.lastGold) J.goldPop = Math.min(J.goldPop, -0.5);
    J.lastGold = gold;
    this.gold.set(gold, fresh || calm);
    const shown = Math.round(this.gold.tick(dt));
    const pk = calm ? 1 : J.goldPop > 0 ? 1 + 0.35 * J.goldPop : J.goldPop < 0 ? 1 + 0.15 * J.goldPop : 1;
    const gt = this.num('gold', String(shown), 0, gy + 1, { size: gfs, color: J.goldShake > 0 ? COL.hurt : COL.coin, weight: 900, align: 'left' });
    gt.scale.set(pk);
    // the pill is as wide as the number at its biggest pop, never narrower than the digits it
    // makes room for (goldDigits), so neither a pop nor a fourth digit runs it over the frame (it
    // used to be a fixed 4.2 font sizes)
    this.probe.set('0'.repeat(this.goldDigits), { h: gfs * NUM_K });
    const need = goldSlotW(gfs, Math.max(gt.numW, this.probe.numW));
    this.gw = fresh || calm || this.gw <= 0 ? need : Math.max(need, glide(this.gw, need, dt, 10));
    const gw = this.gw;
    const gx0 = goldSlotX(W, gw, btns);
    // the quest first: the shake below keeps clear of where it ends
    const qRight = this.quest(f, gy, gx0);
    const room = shakeRoom(W, gx0, gw, qRight, btns);
    const shake = Math.max(-room, Math.min(room, goldShakePx(J.goldShake)));
    const gx = gx0 + shake;
    J.goldAt = { x: gx0 + gfs * 0.8, y: gy };
    const gh = gfs * 1.5;
    J.goldPill = { x: gx, y: gy - gfs * 0.75, w: gw, h: gh, fs: gfs };
    // a refused buy: a red rim that fades out with ui.goldFlash
    const rim0 = goldRim(f.ui.goldFlash ?? 0), rim = rim0 > 0.01 ? rim0 : 0;
    // the pill is drawn where it rests and moved by its shake, so a shake does not redraw it
    if (this.goldSig.start().add(gx0).add(gy).add(gfs).add(gw).add(rim).changed()) {
      const p = this.goldG.p.clear();
      this.bezel(p, gx0, gy - gfs * 0.75, gw, gh, gfs * 0.75);
      p.rrect(gx0, gy - gfs * 0.75, gw, gh, gfs * 0.75, grad(CHROME.slot), CHROME.line, 1.5);
      if (rim > 0) {
        p.a = rim;
        p.rrect(gx0, gy - gfs * 0.75, gw, gh, gfs * 0.75, null, '#f87171', 3);
        p.a = 1;
      }
    }
    this.goldG.g.x = shake;
    this.goldCoin.position.set(gx + gfs * 0.8, gy);
    this.goldCoin.scale.set(gfs * 0.52 * pk);
    gt.position.set(snapPx(gx + gfs * 1.55), snapPx(gy + 1));

    this.plate.draw(this.status, W, bt, cam.hudBot, this.btns.top, dt, calm);
  }

  /** The quest, left of the pill. It wore the same light wooden frame as the gold, so the bar held
   *  two equally loud slots for two very unequal things: what you spend and what you may do next.
   *  It is dark leather now, the lobby's own corner material (index.html .tok), and lights green
   *  for the moment it is finished. */
  /** Draws it and returns where its sign ends on the right (-Infinity when there is no room for it). */
  private quest(f: Frame, gy: number, gx: number): number {
    const eng = f.eng, cam = f.cam, me = f.local, Tme = eng.team[me]!, dt = f.dt;
    const calm = motion.reduce();
    const qp = eng.economy.questOf(me);
    const qx = 8, qw = Math.min(gx - qx - 8 - BEZEL, Math.max(240, cam.hudBot * 4.2));
    if (!(qw > 80)) {
      for (const k of ['quest', 'qprog', 'qreward']) this.hide(k);
      this.qIcon.visible = false;
      this.gilt.hide();
      if (this.questSig.start().add(-1).changed()) this.questG.p.clear();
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
    // gilt brackets on its corners, small enough to keep off the mark, the bar and the reward
    this.gilt.place(qx, gy - qfs * 1.9, qw, qh, Math.min(QUEST_GILT_MAX, qh * 0.28), 1.5);
    // the count is written on the bar, never under 12 px: on a phone held upright the bar (0.8 of a
    // 12 px qfs) was lower than that, and the count stood out of it above and below with the green
    // fill's round end showing through its digits; the bar is as tall as the count needs
    const cfs = Math.max(HUD_MIN_PX, qfs * 0.7);
    // the bar runs on to just short of the reward's coin: it stopped 15 px before it, and on a phone
    // held upright that left a bar no wider than "16/55", the count covering it end to end
    const pbw = qw - 10 - qfs * 3.05 - Math.max(4, qfs * 0.35), pbh = Math.max(qfs * 0.8, cfs * 1.15), pby = gy + qfs * 0.35;
    const lit = flash > 0.01 ? flash : 0;
    if (this.questSig.start().add(qx).add(gy).add(qfs).add(qw).add(lit).add(fill).changed()) {
      const p = this.questG.p.clear();
      p.rrect(qx, gy - qfs * 1.9, qw, qh, 10, grad(QUEST_BACK), CHROME.line, 1.5);
      if (lit > 0) {
        p.a = lit;
        p.rrect(qx, gy - qfs * 1.9, qw, qh, 10, 'rgba(34,140,60,0.92)');
        p.a = 1;
      }
      p.rrect(qx + 10, pby, pbw, pbh, pbh / 2, 'rgba(18,10,3,0.6)', CHROME.line, 1);
      // nothing done yet is an empty bar: the round nub a bar's fill never went under read as a
      // stray green light beside the 0
      if (pbw * fill > 0.5) {
        const pfw = Math.max(pbh, pbw * fill);
        p.rrect(qx + 10, pby, pfw, pbh, pbh / 2, grad(QUEST_FILL));
        p.rrect(qx + 10 + pbh * 0.3, pby + 1, Math.max(0, pfw - pbh * 0.6), pbh * 0.38, pbh * 0.19, grad(CHROME.gloss));
      }
      this.questMarks.coin(qx + qw - qfs * 2.6, gy + qfs * 0.75, qfs * 0.45);
    }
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
    const full = fitAtLeast(t, room);
    if (!full) {
      t = this.text('quest', T('questS_' + qp.q.id), tx, ty, o);
      if (!fitAtLeast(t, room)) fitWidth(t, Math.max(1, room));
    }
    const pop = calm ? 1 : popScale(this.qAge, 0.25);
    const po: LabelOpts = { size: cfs, color: '#fff', weight: 800, stroke: 'rgba(0,0,0,0.6)' };
    const px = qx + 10 + pbw / 2, py = pby + pbh / 2 + 0.5;
    const n = this.num('qprog', `${qp.prog}/${qp.q.need}`, px, py, po);
    // a count too wide to leave the bar showing at both its ends ("38/55" on a phone held upright)
    // says how far it has got alone, when the words above already say how far it has to go
    if (full && n.getLocalBounds().width > pbw - pbh * 1.4) this.num('qprog', String(qp.prog), px, py, po);
    n.scale.set(pop);
    this.num('qreward', String(qp.q.reward), qx + qw - qfs * 2.0, gy + qfs * 0.78, { size: Math.max(HUD_MIN_PX, qfs * 0.85), color: COL.coin, weight: 900, align: 'left' });
    return qx + qw;
  }

  destroy(): void {
    this.probe.destroy({ children: true });
    this.root.destroy({ children: true });
  }
}
