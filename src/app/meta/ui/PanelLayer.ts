// One panel that is up: its frame, the panel in it, and the time between them. A panel may come later
// than its frame (a chunk of its own), the frame may be gone by then, and a language change builds it
// again; all of that is here, so a panel only ever has to know how to fill a clean frame.

import { faultReport } from '../../../shared/faultReport';
import { faultDetail } from '../../faultText';
import { M } from './MetaLang';
import type { MetaPanel, PanelCtx, PanelHost, PanelMaker } from './panel';
import { PanelFrame } from './PanelFrame';
import type { Layout } from './panelList';

/** What a panel's chunk is waited for (ms); after that the frame goes, with a word. */
export const CHUNK_WAIT_MS = 15_000;

export interface LayerOpts {
  id: string;
  layout: Layout;
  /** The title where the panel gives none. */
  title: () => string;
  arg?: unknown;
}

export class PanelLayer {
  readonly frame: PanelFrame;
  readonly id: string;
  /** What the panel's last build took (ms), the wait for its chunk left out. */
  ms = 0;
  private panel: MetaPanel | null = null;
  private gone = false;

  constructor(private readonly o: LayerOpts, private readonly host: PanelHost, private readonly onClose: () => void) {
    this.id = o.id;
    this.frame = new PanelFrame(o.layout, onClose);
    this.frame.title(o.title());
  }

  get arg(): unknown {
    return this.o.arg;
  }

  /** Makes the panel and fills the frame with it; false when it could not be made or the frame went
   *  first. A panel at hand is in before this returns to the event loop: no empty frame is drawn. */
  async fill(make: PanelMaker): Promise<boolean> {
    try {
      const made = make();
      const panel = made instanceof Promise ? await this.coming(made) : made;
      if (this.gone) return false;
      this.panel = panel;
      this.build();
      return true;
    } catch (err) {
      // one broken panel must not take the menu with it; the caller closes the frame and says so
      console.error(`[meta] panel ${this.id}`, err);
      faultReport.report('panel', `${this.id}: ${faultDetail(err)}`);
      return false;
    }
  }

  /** A panel whose chunk is on its way, with the waiting mark up; given up after CHUNK_WAIT_MS, as a
   *  line that hangs never says so. */
  private async coming(made: Promise<MetaPanel>): Promise<MetaPanel> {
    this.frame.wait(true);
    let late!: ReturnType<typeof setTimeout>;
    const over = new Promise<never>((_, no) => (late = setTimeout(() => no(new Error(`not here after ${CHUNK_WAIT_MS} ms`)), CHUNK_WAIT_MS)));
    try {
      return await Promise.race([made, over]);
    } finally {
      clearTimeout(late);
      this.frame.wait(false);
    }
  }

  /** Again, on a clean frame: the language changed. */
  rebuild(): void {
    if (!this.panel || this.gone) return;
    this.panel.drop?.();
    this.build();
    this.panel.shown?.();
  }

  /** The frame is in the page. */
  shown(): void {
    if (!this.gone) this.panel?.shown?.();
  }

  /** Time has passed (`MetaPanel.tick`). */
  tick(): void {
    if (!this.gone) this.panel?.tick?.();
  }

  /** The panel lets go; the frame may stay a moment longer to fade. */
  drop(): void {
    if (this.gone) return;
    this.gone = true;
    this.panel?.drop?.();
  }

  private build(): void {
    const from = performance.now();
    this.frame.clear();
    this.frame.title(this.panel?.title?.() ?? this.o.title());
    this.panel!.build(this.ctx(), this.o.arg);
    this.ms = performance.now() - from;
  }

  private ctx(): PanelCtx {
    const { host, frame } = this;
    const alive = (): boolean => !this.gone;
    return {
      id: this.id,
      body: frame.body,
      foot: frame.foot,
      head: frame.head,
      get alive() {
        return alive();
      },
      close: this.onClose,
      open: (id, arg) => host.open(id, arg),
      toast: (s, ico) => host.toast(s, ico),
      confirm: (q) => host.confirm(q),
      gain: (r, title) => host.gain(r, title),
      info: (what) => host.info(what),
      sound: (cue, vol) => host.sound(cue, vol),
    };
  }
}

/** The name of a panel's system, its title until it has one of its own. */
export const systemTitle = (id: string): string => M(`ui.sys.${id.split('.')[0]}`);
