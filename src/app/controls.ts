// Pointer, wheel and keyboard on the canvas. A tap flips one of the player's cards; on the overview
// button it zooms out to the whole map (or back), and in the overview it zooms back in where it
// landed. A drag, the wheel and WASD / the arrows pan; a
// pinch, Ctrl + the wheel (a trackpad pinch) and Space zoom out and in. On Playgama no key binds
// Esc (rule 1.5.2, host.ts): P alone pauses, and Backspace goes back on the panels and resumes.
// How far each of those moves the camera is gesture.ts, which is the part that can be tested.

import { idx, inMap, worldToHex } from '../sim/hex';
import type { Tile } from '../sim/map';
import { cardCost } from '../sim/economy';
import { $, covered, openPanel } from './dom';
import { markHowto, touchDevice } from './host';
import { backKey, escAllowed, keyboardFocused, noteInput, panelButton, usableButton } from './panelKeys';
import { DRAG_PX, KEY_PAN, dragSlop, panKey, panVector, pinchStep, wheelPan } from './gesture';
import type { Game } from './game';

export class Controls {
  private down = false;
  private id = 0;
  private sx = 0;
  private sy = 0;
  private lx = 0;
  private ly = 0;
  private drag = false;
  /** How far this press may move and still be a tap (by pointer kind, gesture.ts). */
  private slop = DRAG_PX;
  private readonly keys = new Set<string>();
  /** Every pointer down on the canvas (for pinches), and the pinch in progress. */
  private readonly pts = new Map<number, { x: number; y: number }>();
  private pinch: { d: number } | null = null;

  /** Esc is the game's key here (not on Playgama, host.ts). */
  private readonly esc = escAllowed();

  constructor(private readonly g: Game) {
    // the how-to names the controls this device has (Playgama 1.4.7): fingers or keys and the wheel
    markHowto(touchDevice());
  }

  /** Forget held keys and any press in progress (pause, blur, a new match). */
  clear(): void {
    this.keys.clear();
    this.down = false;
    this.pts.clear();
    this.pinch = null;
  }

  install(cv: HTMLCanvasElement): void {
    cv.addEventListener('pointerdown', (e) => this.onDown(cv, e));
    cv.addEventListener('pointermove', (e) => this.onMove(cv, e));
    cv.addEventListener('pointerup', (e) => this.onUp(e));
    cv.addEventListener('pointercancel', (e) => this.onUp(e));
    cv.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      if (panKey(e.code)) this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('pointerdown', () => noteInput(false), true);
  }

  private xy(cv: HTMLCanvasElement, ev: PointerEvent): { x: number; y: number } {
    const rect = cv.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  private tileAt(sx: number, sy: number): Tile | null {
    const w = this.g.renderer.screenToWorld(sx, sy);
    const h = worldToHex(w.x, w.y);
    if (!inMap(h.c, h.r)) return null;
    return this.g.eng.tiles[idx(h.c, h.r)] ?? null;
  }

  private onDown(cv: HTMLCanvasElement, ev: PointerEvent): void {
    ev.preventDefault();
    this.g.sound.unlock();
    // a press that reaches the board: nothing of the host's or an ad's covers it (D185)
    this.g.pause.wake();
    if (!this.g.canLook()) return;
    const p = this.xy(cv, ev);
    this.pts.set(ev.pointerId, p);
    if (this.pts.size === 2) {
      // a second finger: a pinch, not a tap or a drag
      this.down = false;
      this.pinch = { d: this.spread() };
      return;
    }
    if (this.down || this.pinch) return;
    Object.assign(this, {
      down: true, id: ev.pointerId, sx: p.x, sy: p.y, lx: p.x, ly: p.y, drag: false,
      slop: dragSlop(ev.pointerType),
    });
    try {
      cv.setPointerCapture(ev.pointerId);
    } catch {
      /* the pointer is already gone */
    }
  }

  /** The distance between the first two pointers down. */
  private spread(): number {
    const [a, b] = [...this.pts.values()];
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
  }

  private onMove(cv: HTMLCanvasElement, ev: PointerEvent): void {
    if (this.pts.has(ev.pointerId)) this.pts.set(ev.pointerId, this.xy(cv, ev));
    if (this.pinch && this.pts.size >= 2) {
      ev.preventDefault();
      const d = this.spread(), R = this.g.renderer;
      const step = pinchStep(this.pinch.d, d, R.overview);
      if (step === 'out') R.setOverview(true);
      else if (step === 'in') {
        const [a, b] = [...this.pts.values()];
        R.setOverview(false, { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });
      }
      if (step) this.pinch.d = d;
      return;
    }
    if (!this.down || ev.pointerId !== this.id) return;
    ev.preventDefault();
    const p = this.xy(cv, ev);
    const R = this.g.renderer;
    if (!this.drag && Math.hypot(p.x - this.sx, p.y - this.sy) > this.slop) this.drag = true;
    if (this.drag) R.panBy(p.x - this.lx, p.y - this.ly);
    this.lx = p.x;
    this.ly = p.y;
  }

  private onUp(ev: PointerEvent): void {
    this.pts.delete(ev.pointerId);
    if (this.pinch) {
      if (!this.pts.size) this.pinch = null;
      return;
    }
    if (!this.down || ev.pointerId !== this.id) return;
    this.down = false;
    if (this.drag || ev.type === 'pointercancel' || !this.g.canLook()) return;
    this.tapAt(this.sx, this.sy);
  }

  /** A tap: the overview button zooms out to the whole map; in the overview the camera zooms
   *  back in where it landed; otherwise one of my cards gets flipped. */
  private tapAt(sx: number, sy: number): void {
    const g = this.g;
    const R = g.renderer;
    if (R.overviewTap(sx, sy)) {
      g.sound.play('tap', 0.4);
      return;
    }
    if (R.overview) {
      R.setOverview(false, { x: sx, y: sy });
      g.sound.play('tap', 0.4);
      return;
    }
    if (!g.canSteer()) return;
    const t = this.tileAt(sx, sy);
    if (!t) return;
    if (g.eng.team[g.localTeam]!.offers[t.i]! < 0) {
      if (!t.obst) R.markTile(t.i);
      return;
    }
    this.flipCard(t.i);
  }

  /** Ask the sim to build the card on tile ti. The card flips at once; the build (or "not
   *  enough gold") comes back from the sim, the same tick offline, a frame or two later online. */
  private flipCard(ti: number): void {
    const g = this.g;
    const tm = g.eng.team[g.localTeam]!;
    const cost = cardCost(tm.offers[ti]!);
    g.collector.flipTile(ti);
    if (tm.gold >= cost) g.renderer.flipCard(ti);
    g.renderer.markTile(ti);
    g.sound.play('tap', 0.6);
  }

  private onWheel(ev: WheelEvent): void {
    if (!this.g.canLook()) return;
    ev.preventDefault();
    const R = this.g.renderer;
    if (ev.ctrlKey) {
      // Ctrl + the wheel, or a trackpad pinch (which browsers send as one)
      if (ev.deltaY > 0 && !R.overview) R.setOverview(true);
      else if (ev.deltaY < 0 && R.overview) {
        const rect = (ev.target as HTMLElement).getBoundingClientRect();
        R.setOverview(false, { x: ev.clientX - rect.left, y: ev.clientY - rect.top });
      }
      return;
    }
    const pan = wheelPan(ev, R.cam.W, R.cam.H);
    R.panBy(pan.x, pan.y);
  }

  /** Held arrow / WASD keys glide the camera (screen directions; the red side's view is flipped). */
  keyPan(dt: number): void {
    if (!this.keys.size || !this.g.canLook()) return;
    const { x, y } = panVector(this.keys);
    if (x || y) this.g.renderer.panBy(-x * KEY_PAN * dt, -y * KEY_PAN * dt);
  }

  private onKeyDown(ev: KeyboardEvent): void {
    const g = this.g;
    noteInput(true);
    // the loading screen over a match on its way (boot.ts artGate) takes no keys, as it takes no
    // taps: a back key under it would leave the brief while the match it waits for still starts
    if (covered()) return;
    const t = ev.target;
    if (t instanceof HTMLInputElement && t.type === 'text') {
      // the room code: Enter joins, Esc leaves the lobby (not on Playgama: its Back button does)
      if (ev.code === 'Enter' || ev.code === 'NumpadEnter') {
        ev.preventDefault();
        $('joinBtn').click();
      } else if (ev.code === 'Escape' && this.esc) {
        ev.preventDefault();
        $('onlineBack').click();
      }
      return;
    }
    // a control reached with Tab keeps its own Enter / Space (and a slider its arrows)
    // the pause menu (a solo match): Esc / P toggle it (P alone on Playgama), Enter / Space and the
    // panels' back key (Backspace on Playgama) close it too
    const pauseKey = (ev.code === 'Escape' && this.esc) || ev.code === 'KeyP';
    const ownKey = keyboardFocused(t) && (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space');
    const closes = pauseKey || ev.code === 'Enter' || ev.code === 'Space' || ev.code === backKey(this.esc);
    if (g.pause.userPause && !ownKey && closes) {
      ev.preventDefault();
      if (!ev.repeat) $('pResume').click();
      return;
    }
    if (pauseKey && g.pause.canPause()) {
      ev.preventDefault();
      if (!ev.repeat) $('pauseBtn').click();
      return;
    }
    if (ownKey) return;
    const panel = openPanel();
    if (panel && g.state !== 'match') {
      if (keyboardFocused(t) && t.tagName === 'INPUT' && ev.code.startsWith('Arrow')) return;
      const id = panelButton(panel, ev.code, usableButton, backKey(this.esc));
      if (id) {
        ev.preventDefault();
        g.sound.unlock();
        if (!ev.repeat) $(id).click();
      }
      return;
    }
    if (panKey(ev.code)) {
      ev.preventDefault();
      g.sound.unlock();
      if (g.canLook()) this.keys.add(ev.code);
    } else if (ev.code === 'Space' && g.state === 'match') {
      ev.preventDefault();
      if (g.canLook() && !ev.repeat) g.renderer.setOverview(!g.renderer.overview);
    }
  }
}
