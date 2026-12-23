// "Searching for an opponent": names and faces run by for a moment, then stop at the one who has been
// found, and the versus screen follows. Who it is was settled before (RivalMaker.ts); how long it takes
// is chance's and nobody's record. A change of language builds the panel anew: the search goes on
// from where it was.

import type { MetaDeps } from '../core/metaDeps';
import type { MetaRival } from '../core/metaRival';
import { el, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { motion } from '../../../view/motion';
import { NAMES } from './nameList';
import { RivalFace } from './RivalFace';
import './arena.css';

/** The search takes this long, ms, and a second is spent looking at who it is. */
const FROM = 1500, TO = 4000, FOUND = 900;
/** Between two names running by. */
const STEP = 110, CALM_STEP = 700;

export class MatchPanel implements MetaPanel {
  private timers: Array<ReturnType<typeof setTimeout>> = [];
  private rival: MetaRival | null = null;
  /** When the search is over, performance.now ms. */
  private till = 0;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('ui.sys.arena');
  }

  build(ctx: PanelCtx): void {
    this.till ||= performance.now() + FROM + Math.random() * (TO - FROM);
    const face = new RivalFace(), name = el('b', 'm-arena-name'), says = el('p', 'm-arena-says', M('arena.search'));
    says.setAttribute('role', 'status');
    const reel = el('div', 'm-arena-reel', face.el, name);
    ctx.body.append(el('div', 'm-arena-seek', el('span', 'm-arena-ring'), reel, says));
    ctx.foot.append(new MetaButton({ label: M('ui.cancel'), kind: 'wood', onTap: () => ctx.close() }).el);
    const run = (): void => {
      if (performance.now() >= this.till) return found();
      const n = NAMES[Math.floor(Math.random() * NAMES.length)]!;
      text(name, n);
      face.rival(n, Math.floor(Math.random() * 4));
      this.timers = [setTimeout(run, motion.reduce() ? CALM_STEP : STEP)];
    };
    const found = (): void => {
      // asked for now and not before: a match counted while this was open brings another
      const rival = (this.rival ??= this.deps.hub.registry.get('arena').rival());
      text(name, rival.name);
      face.rival(rival.name, rival.frame);
      text(says, M('arena.found'));
      reel.classList.add('found');
      ctx.sound('quest');
      this.timers = [setTimeout(() => {
        if (!ctx.alive) return;
        ctx.close();
        ctx.open('arena.vs', rival);
      }, FOUND)];
    };
    run();
  }

  drop(): void {
    for (const t of this.timers.splice(0)) clearTimeout(t);
  }
}
