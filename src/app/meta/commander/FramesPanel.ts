// The avatar frames: the player's portrait in the one that was tapped, how to come by it, and all of
// them under it. A tap on one of the player's own puts it on; on another it is only looked at.

import { bigName } from '../arena/tierFace';
import { FRAME_LV } from '../core/economy/commander';
import type { MetaDeps } from '../core/metaDeps';
import { el, text } from '../ui/el';
import { Face } from '../ui/Face';
import type { Cell } from '../ui/GridCell';
import type { IconName } from '../ui/iconList';
import { IconGrid } from '../ui/IconGrid';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { FramePlace } from './FrameShelf';
import './commander.css';

/** The small tiers of a big one: the frame of the n-th big tier comes at the first of its own. */
const STEPS = 3;

export class FramesPanel implements MetaPanel {
  private off: Array<() => void> = [];
  /** The one being looked at; null: the one worn. */
  private looked: number | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('ui.good.frame');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, shelf = hub.registry.get('commander').frames;
    const face = new Face(), name = el('b', 'm-heroName'), how = el('p', 'm-hint');
    how.setAttribute('role', 'status');
    const grid = new IconGrid([], (key) => {
      const frame = Number(key), place = shelf.places().find((p) => p.frame === frame);
      if (!place) return;
      this.looked = frame;
      if (place.owned) ctx.sound(shelf.wear(frame) ? 'build' : 'tap');
      show(); // said by the bus too when it was put on, but not when it is only looked at
    });
    const show = (): void => {
      const { worn } = shelf, places = shelf.places(), at = places.find((p) => p.frame === (this.looked ?? worn)) ?? places[0]!;
      face.me(at.frame);
      text(name, this.name(at));
      text(how, this.how(at));
      grid.set(places.map((p) => this.cell(p, worn)));
    };
    show();
    ctx.body.append(el('div', 'm-commander-look', face.el, name, how), grid.el);
    const { bus } = hub;
    this.off = [bus.on('open', show), bus.on('grant', show), bus.on('frameWorn', show)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private cell(p: FramePlace, worn: number): Cell {
    const state = p.frame === worn ? 'on' : p.owned ? 'plain' : 'locked';
    return { key: String(p.frame), icon: p.frame ? (`rw_frame_${p.frame}` as IconName) : 'avatar', name: this.name(p), state };
  }

  private name({ from, frame }: FramePlace): string {
    if (from === 'plain') return M('commander.framePlain');
    if (from === 'arena') return bigName(frame * STEPS);
    return from === 'road' ? M('ui.lv', { n: FRAME_LV }) : M(from === 'first' ? 'shop.first' : 'pass.king');
  }

  /** How to get it; nothing for the plain one. */
  private how(p: FramePlace): string {
    if (p.from === 'plain') return '';
    if (p.from === 'arena') return M('commander.frameArena', { s: this.name(p) });
    return p.from === 'road' ? M('commander.frameLv', { n: FRAME_LV }) : M('commander.framePack', { s: this.name(p) });
  }
}
