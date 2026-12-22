// Which panel an id opens. The systems' panels are found, not listed: a directory next to this one
// with a panels.ts puts its own in (`export default ((deps) => ({ recruit: () => new ... }))`), so two
// sessions never write to the same file to be seen.

import type { MetaDeps } from '../core/metaDeps';
import { ComingSoon } from './ComingSoon';
import type { PanelMaker, PanelSet } from './panel';
import type { PanelId } from './panelList';

const SETS = import.meta.glob<{ default: PanelSet }>('../*/panels.ts', { eager: true });

export class PanelBook {
  private readonly makers = new Map<PanelId, PanelMaker>();

  /** Every system's panels, each given `deps`: the game itself, from `home`. */
  static found(deps: MetaDeps, sets: Readonly<Record<string, { default: PanelSet }>> = SETS): PanelBook {
    const book = new PanelBook();
    for (const path of Object.keys(sets).sort()) book.add(sets[path]!.default(deps));
    return book;
  }

  /** Puts panels in. An id taken twice is a mistake that would show the wrong panel: it throws. */
  add(set: Partial<Record<PanelId, PanelMaker>>): void {
    for (const [id, make] of Object.entries(set) as Array<[PanelId, PanelMaker]>) {
      if (this.makers.has(id)) throw new Error(`two panels for '${id}'`);
      this.makers.set(id, make);
    }
  }

  has(id: PanelId): boolean {
    return this.makers.has(id);
  }

  maker(id: PanelId): PanelMaker {
    return this.makers.get(id) ?? (() => new ComingSoon());
  }
}
