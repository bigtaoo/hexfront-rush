// The panels over the page, one on the other: a troop's own over the troops, the question over that.
// Only the top one takes taps, keys and the reader's cursor. It works without the page shell too: the
// results put their three cards up through it over the game's own panel.

import { motion } from '../../../view/motion';
import { enterFrames, exitFrames, play, riseFrames } from '../../anim';
import type { Cue } from '../../audio';
import type { Reward } from '../core/reward';
import { ConfirmBox } from './ConfirmBox';
import { el } from './el';
import type { IconName } from './iconList';
import { ItemInfo } from './ItemInfo';
import { rewardIcon } from './MetaIcon';
import { M } from './MetaLang';
import type { ConfirmOpts, InfoOpts, PanelHost, PanelMaker } from './panel';
import type { PanelBook } from './PanelBook';
import { PanelLayer, systemTitle, type LayerOpts } from './PanelLayer';
import { PANELS, type PanelId } from './panelList';
import { RewardPopup } from './RewardPopup';
import { ToastQueue } from './ToastQueue';
import { rewardName, rewardRarity } from './words';

/** As the game's own panels (dom.ts). */
export const ENTER_MS = 200;
export const EXIT_MS = 150;

export interface StackOpts {
  book: PanelBook;
  sound?: (cue: Cue, vol?: number) => void;
  /** Called when a panel came or went; `covered`: a full one hides everything under it. */
  onChange?: (depth: number, covered: boolean) => void;
  /** Turns to the page a panel is, when it is one and the pages are up; false: it is opened here. */
  turn?: (id: PanelId) => boolean;
  /** The last thing the player did was a key: a panel that opens takes the focus. */
  byKey?: () => boolean;
}

/** A panel that was opened: `from`, the one it came up over ('': none), and what its build took (ms). */
export interface Opened {
  id: string;
  from: string;
  ms: number;
}

interface Up {
  layer: PanelLayer;
  /** What had the focus before it. */
  from: Element | null;
  /** In and at rest: what is under a full one need not be drawn. */
  still: boolean;
  onGone?: () => void;
}

export class PanelStack implements PanelHost {
  readonly el: HTMLElement;
  /** Told of every panel opened by its id once it is in; not of the questions and the popups. */
  opened: ((o: Opened) => void) | null = null;
  private readonly layers = el('div', 'm-layers');
  private readonly toasts = new ToastQueue();
  private readonly ups: Up[] = [];
  /** What the card about a reward says; its name alone until the home says more (home/GoodsInfo.ts). */
  about = (r: Reward): InfoOpts => ({ icon: rewardIcon(r), name: rewardName(r), rarity: rewardRarity(r) ?? undefined });

  constructor(private readonly o: StackOpts) {
    this.el = el('div', 'm-over', this.layers, this.toasts.el);
  }

  get depth(): number {
    return this.ups.length;
  }

  /** The panel on top, or null. */
  get top(): PanelLayer | null {
    return this.ups[this.ups.length - 1]?.layer ?? null;
  }

  /** Opens a panel over what is there. One that is up already comes to the top anew, and what was over
   *  it goes: a troop -> the recruits -> that troop again is one step back, not a third panel. */
  open(id: PanelId, arg?: unknown): void {
    if (this.o.turn?.(id)) return;
    const at = this.ups.findIndex((u) => u.layer.id === id), from = this.top?.id ?? '';
    if (at >= 0) while (this.ups.length > at) this.remove(false);
    void this.push({ id, layout: PANELS[id] === 'page' ? 'full' : PANELS[id], title: () => systemTitle(id), arg }, this.o.book.maker(id), undefined, (ms) => this.opened?.({ id, from, ms }));
  }

  /** The top panel goes; false when there was none. */
  close(): boolean {
    if (!this.ups.length) return false;
    this.remove(true);
    return true;
  }

  closeAll(): void {
    while (this.ups.length) this.remove(false);
    this.toasts.clear();
  }

  toast(text: string, icon?: IconName): void {
    this.toasts.show(text, icon);
  }

  confirm(o: ConfirmOpts): Promise<boolean> {
    let yes = false;
    return new Promise((done) => {
      const box = (): ConfirmBox => new ConfirmBox(o, () => (yes = true));
      void this.push({ id: 'confirm', layout: 'dialog', title: () => o.title }, box, () => done(yes));
    });
  }

  gain(rewards: readonly Reward[], title?: string): Promise<void> {
    if (!rewards.length) return Promise.resolve();
    return new Promise((done) => {
      void this.push({ id: 'gain', layout: 'dialog', title: () => title ?? M('ui.got') }, () => new RewardPopup(rewards, title), done);
    });
  }

  info(what: Reward | InfoOpts): void {
    const say = (): InfoOpts => ('k' in what ? this.about(what) : what);
    void this.push({ id: 'info', layout: 'dialog', title: () => say().name }, () => new ItemInfo(say));
  }

  sound(cue: Cue, vol?: number): void {
    this.o.sound?.(cue, vol);
  }

  /** Every panel up, built again in the new language. */
  rebuild(): void {
    for (const u of this.ups) u.layer.rebuild();
  }

  private async push(o: LayerOpts, make: PanelMaker, onGone?: () => void, onIn?: (ms: number) => void): Promise<void> {
    const layer = new PanelLayer(o, this, () => this.closeLayer(layer));
    const up: Up = { layer, from: document.activeElement, still: false, onGone };
    this.ups.push(up);
    const filled = layer.fill(make);
    this.layers.append(layer.frame.el);
    this.enter(up);
    this.settle();
    const ok = await filled;
    if (!this.ups.includes(up)) return;
    if (!ok) {
      this.closeLayer(layer);
      return this.toast(M('ui.failed'));
    }
    layer.shown();
    if (this.top === layer && this.o.byKey?.()) this.focus(layer);
    onIn?.(layer.ms);
  }

  /** A panel closes itself: the ones over it (a question it asked) go with it. */
  private closeLayer(layer: PanelLayer): void {
    if (!this.ups.some((u) => u.layer === layer)) return;
    while (this.top !== layer) this.remove(false);
    this.remove(true);
  }

  private remove(fade: boolean): void {
    const u = this.ups.pop();
    if (!u) return;
    const f = u.layer.frame.el;
    u.layer.drop();
    f.classList.add('leaving');
    const out = fade ? play(f, exitFrames(), EXIT_MS, 0, { fill: 'forwards' }) : null;
    // by the clock and not by the animation's own end: a page in the background never ends one
    if (out) setTimeout(() => f.remove(), EXIT_MS);
    else f.remove();
    this.settle();
    if (this.o.byKey?.() && u.from instanceof HTMLElement && u.from.isConnected) u.from.focus();
    u.onGone?.();
  }

  private enter(u: Up): void {
    const { el: f, layout } = u.layer.frame;
    const calm = motion.reduce();
    play(f, enterFrames(true), ENTER_MS);
    if (!calm && layout === 'dialog') play(f.firstElementChild!, riseFrames(), ENTER_MS);
    setTimeout(() => {
      u.still = true;
      if (this.ups.includes(u)) this.settle();
    }, ENTER_MS);
  }

  /** Who may be touched and who need not be drawn. */
  private settle(): void {
    let over = false, covered = false;
    for (let i = this.ups.length - 1; i >= 0; i--) {
      const { layer, still } = this.ups[i]!;
      const f = layer.frame.el;
      f.toggleAttribute('inert', over);
      f.classList.toggle('hidden', covered);
      over = true;
      covered ||= still && layer.frame.layout === 'full';
    }
    this.o.onChange?.(this.ups.length, covered);
  }

  private focus(layer: PanelLayer): void {
    const f = layer.frame;
    (f.foot.querySelector<HTMLElement>('.btn:not(.wood):not(:disabled)') ?? f.el.querySelector<HTMLElement>('[data-back]'))?.focus();
  }
}
