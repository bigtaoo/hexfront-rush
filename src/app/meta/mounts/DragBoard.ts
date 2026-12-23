// Dragging from spot to spot of a panel with a finger or the mouse. The picture follows as a copy that
// only its transform moves; where the spots are is measured once, as the drag begins, so nothing is
// laid out while it goes. Held near the top or the bottom of what scrolls, it takes the page along.
// A press that does not move stays the button's own tap.

import { motion } from '../../../view/motion';
import { play } from '../../anim';

export interface DragHost {
  /** The picture to carry from `spot`; null: there is nothing to carry. */
  lift(spot: number): HTMLElement | null;
  /** It is over `to` now (-1: over none, or the one it came from). */
  over(from: number, to: number): void;
  /** Let go over `to`: true if something came of it, else it goes back. */
  land(from: number, to: number): boolean;
  /** It is in no hand any more, whatever came of it. */
  done(): void;
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}
interface Hold {
  id: number;
  from: number;
  x: number;
  y: number;
  /** Where the finger is now. */
  px: number;
  py: number;
  /** Absent until it has moved far enough to be a drag. */
  ghost?: HTMLElement;
  to: number;
  at: string;
}

/** So far a finger may slip and still have tapped. */
const SLIP = 6;
/** The gaps between spots belong to the spots. */
const EDGE = 4;
const BACK_MS = 140;
/** So near the edge of what scrolls the page goes along, by up to so much a frame. */
const RIM = 44, PACE = 11;

export class DragBoard {
  private hold: Hold | null = null;
  private rects: Rect[] = [];
  private room: Rect = { left: 0, top: 0, width: 0, height: 0 };
  private dragged = false;
  /** What of the page was to be seen as the drag began, and how far it was scrolled. */
  private view: Rect = { left: 0, top: 0, width: 0, height: 0 };
  private top = 0;
  private frame = 0;

  /** `root` holds the spots and is what the picture stays inside of; `page` is what scrolls it. */
  constructor(
    private readonly root: HTMLElement,
    private readonly page: HTMLElement,
    private readonly spots: readonly HTMLElement[],
    private readonly host: DragHost,
    private readonly measure: (e: HTMLElement) => Rect = (e) => e.getBoundingClientRect(),
  ) {
    spots.forEach((spot, i) => {
      spot.addEventListener('pointerdown', (e) => this.down(i, e));
      spot.addEventListener('pointermove', (e) => this.move(e));
      spot.addEventListener('pointerup', (e) => this.up(e));
      spot.addEventListener('pointercancel', (e) => this.lost(e));
      spot.addEventListener('lostpointercapture', (e) => this.lost(e));
      // the picture itself is not to be dragged out by the browser
      spot.addEventListener('dragstart', (e) => e.preventDefault());
    });
    page.addEventListener('scroll', () => {
      if (this.hold?.ghost) this.carry(this.hold);
    });
  }

  /** Whether the click just heard is only the end of a drag. */
  get clicked(): boolean {
    const was = this.dragged;
    this.dragged = false;
    return !was;
  }

  /** Puts down what is held, with nothing done. */
  stop(): void {
    const { hold } = this;
    this.hold = null;
    if (!hold?.ghost) return;
    hold.ghost.remove();
    this.host.done();
  }

  private down(from: number, e: PointerEvent): void {
    this.dragged = false;
    if (this.hold || e.button !== 0) return;
    this.hold = { id: e.pointerId, from, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, to: -1, at: '' };
  }

  private move(e: PointerEvent): void {
    const { hold } = this;
    if (!hold || e.pointerId !== hold.id) return;
    hold.px = e.clientX;
    hold.py = e.clientY;
    if (!hold.ghost && (Math.hypot(hold.px - hold.x, hold.py - hold.y) < SLIP || !this.begin(hold))) return;
    this.carry(hold);
    this.frame ||= requestAnimationFrame(this.along);
  }

  /** The picture to the finger, and the spot it is over told. */
  private carry(hold: Hold): void {
    const from = this.rects[hold.from]!, { room } = this, py = hold.py + this.page.scrollTop - this.top;
    const x = within(from.left + hold.px - hold.x, room.left, room.left + room.width - from.width) - room.left;
    const y = within(from.top + py - hold.y, room.top, room.top + room.height - from.height) - room.top;
    hold.at = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    hold.ghost!.style.transform = `${hold.at} scale(1.12)`;
    const hit = this.rects.findIndex((r) => hold.px >= r.left - EDGE && hold.px < r.left + r.width + EDGE && py >= r.top - EDGE && py < r.top + r.height + EDGE);
    const to = hit === hold.from ? -1 : hit;
    if (to === hold.to) return;
    hold.to = to;
    this.host.over(hold.from, to);
  }

  /** One frame of the page going along, for as long as the finger is at an edge it was moved towards. */
  private readonly along = (): void => {
    this.frame = 0;
    const { hold, page, view } = this;
    if (!hold?.ghost) return;
    const up = hold.py < hold.y ? view.top + RIM - hold.py : 0, down = hold.py > hold.y ? hold.py - (view.top + view.height - RIM) : 0;
    const deep = Math.min(1, Math.max(up, down) / RIM), was = page.scrollTop;
    if (deep <= 0) return;
    page.scrollTop = was + Math.ceil(deep * PACE) * (up > 0 ? -1 : 1);
    if (page.scrollTop !== was) this.frame = requestAnimationFrame(this.along);
  };

  /** The press has become a drag: false if there is nothing to drag. */
  private begin(hold: Hold): boolean {
    const ghost = this.host.lift(hold.from), spot = this.spots[hold.from]!;
    if (!ghost) {
      this.hold = null;
      return false;
    }
    this.rects = this.spots.map((s) => this.measure(s));
    this.room = this.measure(this.root);
    this.view = this.measure(this.page);
    this.top = this.page.scrollTop;
    const { width } = this.rects[hold.from]!;
    ghost.style.width = `${width}px`;
    ghost.style.height = `${width}px`;
    hold.ghost = ghost;
    this.dragged = true;
    this.root.append(ghost);
    spot.setPointerCapture?.(hold.id);
    this.host.over(hold.from, -1);
    return true;
  }

  private up(e: PointerEvent): void {
    const { hold } = this;
    if (!hold || e.pointerId !== hold.id) return;
    this.hold = null;
    const { ghost, from, to } = hold;
    if (!ghost) return;
    const did = to >= 0 && this.host.land(from, to);
    this.host.done();
    if (did || motion.reduce()) return ghost.remove();
    const r = this.rects[from]!, home = `translate3d(${(r.left - this.room.left).toFixed(1)}px, ${(r.top - this.room.top).toFixed(1)}px, 0)`;
    const back = play(ghost, [{ transform: `${hold.at} scale(1.12)` }, { transform: home }], BACK_MS);
    if (!back) return ghost.remove();
    ghost.style.transform = home;
    back.onfinish = back.oncancel = () => ghost.remove();
  }

  private lost(e: PointerEvent): void {
    if (e.pointerId === this.hold?.id) this.stop();
  }
}

const within = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(Math.max(lo, hi), v));
