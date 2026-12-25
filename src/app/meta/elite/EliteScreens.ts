// The campaign's own screens (campaignUi.ts) with what the elite stages add to them: a third tab over
// the chapter map; on the map each stage's power, whose card it gives and the day's repeat; in the
// brief what each goal pays; and, before and after a match too strong for the player, the way to what
// makes them stronger. There is no elite panel of its own: it would be the same map and brief again.
//
// The parts with the kit's look are a chunk (EliteParts.ts) that the new home has loaded already;
// where it has not, they are put in when it comes, unless another screen was drawn meanwhile.

import { GOAL_WIN, STAGES_PER_CHAPTER, eliteOpen } from '../../campaign';
import { showBrief, showChapter, type BriefKind, type EliteLook } from '../../campaignUi';
import { $ } from '../../dom';
import { lazy } from '../../../shared/lazy';
import type { MetaHub } from '../core/metaHub';
import { M } from '../ui/MetaLang';
import { ElitePay, eliteDaily, elitePays } from './ElitePay';
import type * as Parts from './EliteParts';
import { elitePower } from './eliteRival';

export class EliteScreens {
  /** The elite stages are the ones chosen (for this visit, as Hard is). */
  on = false;
  /** Opens what makes the player stronger: the page wires it. Without it there is no button. */
  onGrow: (() => void) | null = null;
  private parts: typeof Parts | null = null;
  private loading: Promise<void> | null = null;
  /** Which drawing is up. */
  private turn = 0;

  constructor(private readonly hub: MetaHub) {}

  /** The tab's word; empty while the system is not open to this player, or its words are not in. */
  get tab(): string {
    const word = this.hub.gate.open('elite') ? M('elite.tab') : '';
    return word === 'elite.tab' ? '' : word;
  }

  /** The map shows the elite stages. */
  get shown(): boolean {
    return this.on && this.tab !== '';
  }

  /** What the campaign's screens say of the elite stages. */
  private get look(): EliteLook {
    return { tab: this.tab, shown: this.shown, twist: M('elite.side') };
  }

  /** Draws the chapter map (showChapter), the elite stages' while they are chosen. */
  chapter(ch: number, hard: boolean, pick: (id: number) => void, mine: number): void {
    showChapter(this.hub.save, ch, hard, pick, mine, this.look);
    const { save } = this.hub, grid = $('stageGrid'), pay = new ElitePay(save), { day } = this.hub.clock.moment();
    this.draw((p) => {
      p.clear(grid);
      if (!this.shown) return;
      let open = false;
      [...grid.children].forEach((b, s) => {
        const id = ch * STAGES_PER_CHAPTER + s, can = eliteOpen(save.hard, id);
        open ||= can;
        // its card waits: never won, or won before and the day's repeat is still to be had
        p.stage(b as HTMLElement, elitePower(id), mine, elitePays(id, GOAL_WIN).find((r) => r.k === 'breakcard')!, !(pay.paid(id) & GOAL_WIN) || pay.again(id, day));
      });
      p.day(grid, open, pay.anyAgain(day), pay.done(day));
    });
  }

  /** Draws the brief (showBrief); an elite stage's with both powers and what each goal pays. */
  brief(m: BriefKind, mine: number): void {
    showBrief(this.hub.save, m, mine, this.look);
    if (m.kind !== 'elite') {
      this.turn++;
      return;
    }
    const { save } = this.hub, { id } = m, rival = $('briefRival'), goals = $('briefGoals'), pay = new ElitePay(save), again = pay.again(id, this.hub.clock.moment().day);
    this.draw((p) => {
      p.powers(rival, elitePower(id), mine, this.onGrow);
      [...goals.children].forEach((li, i) => p.goal(li as HTMLElement, elitePays(id, 1 << i), !!(pay.paid(id) & (1 << i))));
      if (again) p.again(goals, eliteDaily(id));
    });
  }

  /** The results of a lost one: `tip` is its line of advice. */
  lost(tip: HTMLElement, id: number, mine: number): void {
    this.draw((p) => p.lost(tip, elitePower(id), mine, this.onGrow));
  }

  private draw(how: (p: typeof Parts) => void): void {
    const turn = ++this.turn;
    if (this.parts) return how(this.parts);
    // nothing of it is up yet, and nothing will be for a player it is not open to
    if (!this.hub.gate.open('elite')) return;
    void this.load().then(() => {
      if (this.parts && turn === this.turn) how(this.parts);
    });
  }

  /** A network that fails is asked again next time. */
  private load(): Promise<void> {
    return (this.loading ??= lazy(() => import('../ui/besideGame'), 'elite').then(async ({ EliteParts }) => {
      await EliteParts.ready();
      this.parts = EliteParts;
    }).catch(() => {
      this.loading = null;
    }));
  }
}
