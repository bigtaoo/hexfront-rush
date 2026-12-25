// The results panel's side of an arena match: it fetches the strip while the match is on and puts it
// into the card once the match is in the books (arena.ts onClimb), over the rewards' strip. Taken out
// again when the results are gone, so no other match's results and no replay's show it. In the first
// load, for matchLaunch.ts asks for it as an arena match begins; the strip itself is not.

import { motion } from '../../../view/motion';
import { play, popFrames } from '../../anim';
import { lazy } from '../../../shared/lazy';
import type { MetaHub } from '../core/metaHub';
import type { ClimbStrip } from './ClimbStrip';
import type { Climb } from './Ladder';

/** After the title, with the stats (result.ts REVEAL): it is what the match was played for. */
const STRIP_AT = 260;
/** The card's two halves stand side by side (index.html, .card.res). */
const SIDE_BY_SIDE = '(max-height: 560px) and (min-aspect-ratio: 5/4)';

/** What it needs of the game. */
export interface ClimbHost {
  readonly state: string;
  readonly hub: Pick<MetaHub, 'registry'>;
}

export class ClimbShow {
  private Strip: typeof ClimbStrip | null = null;
  private loading: Promise<void> | null = null;
  private strip: ClimbStrip | null = null;
  private watch: MutationObserver | null = null;
  /** Which match's results are meant: a chunk that comes late finds the next one's and stays out. */
  private turn = 0;

  constructor(private readonly g: ClimbHost) {}

  /** An arena match begins. */
  ready(): void {
    this.turn++;
    if (typeof document === 'undefined') return;
    this.clear();
    void this.load();
    this.g.hub.registry.get('arena').onClimb = (c) => void this.show(c);
  }

  private async show(c: Climb): Promise<void> {
    const turn = this.turn, since = performance.now();
    if (!this.Strip) await this.load();
    const panel = document.getElementById('result');
    if (!this.Strip || !panel || turn !== this.turn || this.g.state !== 'result') return;
    this.clear();
    const strip = (this.strip = new this.Strip(c)), late = Math.max(0, STRIP_AT - (performance.now() - since));
    if (globalThis.matchMedia?.(SIDE_BY_SIDE).matches) panel.querySelector('.resL')!.append(strip.el);
    else panel.querySelector('#resStats')!.before(strip.el);
    panel.classList.add('m-arena-on');
    if (!motion.reduce()) play(strip.el, popFrames(false, 18), 280, late);
    strip.run(late + 280);
    // the panel fades out first and is hidden then (dom.ts panelOut): gone with it, nothing jumps
    this.watch = new MutationObserver(() => panel.classList.contains('hidden') && this.clear());
    this.watch.observe(panel, { attributes: true, attributeFilter: ['class'] });
  }

  private clear(): void {
    this.watch?.disconnect();
    this.watch = null;
    if (!this.strip) return;
    this.strip.drop();
    this.strip.el.remove();
    this.strip = null;
    document.getElementById('result')?.classList.remove('m-arena-on');
  }

  /** The strip's chunk with its styles and words; a network that fails is asked again next time. */
  private load(): Promise<void> {
    return (this.loading ??= lazy(() => import('../ui/besideGame'), 'climb').then(async (m) => {
      await m.ClimbStrip.ready();
      this.Strip = m.ClimbStrip;
    }).catch(() => {
      this.loading = null;
    }));
  }
}
