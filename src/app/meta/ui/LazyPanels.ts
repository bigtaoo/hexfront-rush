// One system's panels as a chunk of their own (D678). A panel asked for before the chunk is here comes
// a moment later, under the frame's waiting mark (PanelLayer.ts); once it is here every panel is made
// on the spot, as if it had been in the home's own chunk. PanelWarmer.ts fetches it ahead of that.

import { lazy } from '../../../shared/lazy';
import type { MetaPanel } from './panel';

/** What of it the home needs: to have it fetched. */
export type PanelPart = Pick<LazyPanels<unknown>, 'warm'>;

export class LazyPanels<T> {
  private here: T | null = null;

  /** `fetch` is the import itself, spelled out for the bundler; `name` what a fault report calls it. */
  constructor(private readonly fetch: () => Promise<T>, private readonly name: string) {}

  /** The panel `make` takes out of the chunk: at once when that is here. */
  panel(make: (chunk: T) => MetaPanel): MetaPanel | Promise<MetaPanel> {
    if (this.here) return make(this.here);
    return lazy(this.fetch, this.name).then((chunk) => make((this.here = chunk)));
  }

  /** Fetches the chunk ahead of need. Nobody waits for it, so a failure is the caller's to swallow and
   *  is not reported: the panel itself asks again, and says so when that fails too. */
  async warm(): Promise<void> {
    this.here ??= await this.fetch();
  }
}
