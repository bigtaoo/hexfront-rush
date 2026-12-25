// Which panel an id opens. The systems' panels are found, not listed: a directory next to this one
// with a panels.ts puts its own in (`export default ((deps) => ({ recruit: () => new ... }))`), so two
// sessions never write to the same file to be seen. One whose panels are a chunk of their own exports
// that too (`parts`), for the home to fetch ahead.

import type { MetaDeps } from '../core/metaDeps';
import { ComingSoon } from './ComingSoon';
import type { PanelPart } from './LazyPanels';
import type { PanelMaker, PanelSet } from './panel';
import type { PanelId } from './panelList';

interface Found {
  default: PanelSet;
  parts?: readonly PanelPart[];
}

const SETS = import.meta.glob<Found>('../*/panels.ts', { eager: true });

export class PanelBook {
  /** The chunks its panels come in. */
  readonly parts: PanelPart[] = [];
  private readonly makers = new Map<PanelId, PanelMaker>();

  /** Every system's panels, each given `deps`: the game itself, from `home`. */
  static found(deps: MetaDeps, sets: Readonly<Record<string, Found>> = SETS): PanelBook {
    const book = new PanelBook();
    for (const path of Object.keys(sets).sort()) {
      book.add(sets[path]!.default(deps));
      book.parts.push(...(sets[path]!.parts ?? []));
    }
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
