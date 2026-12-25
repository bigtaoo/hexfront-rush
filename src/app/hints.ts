// First-time hints: after the tutorial, a rule the player has not met yet is said once, on the
// tutorial's hint pill, the first time it matters in a solo match: the gold mine (one on offer
// with none standing), the map's time limit (a little into the match), the siege (shortly before it), the mystery
// card (the first one offered) and the troop cap (the first time the army reaches it). One at a
// time, for HINT_SECS, with a pause between; each is kept in the save (Save.hints) once it has
// been up for its whole time, so one cut short by the end of the match comes back. They say how
// the game works, never what a face-down card holds.
// The first stage keeps to what the tutorial teaches: its first minute is the tutorial's four
// lines, and the time limit and the mystery card would come on top of them, so those two wait for
// the next stage (1-2 on). A hint never follows the tutorial's last line without a pause.
// One more line is said, every match it applies and never kept: that the rival has been eased
// after losses in a row (campaignUi.ts reliefSteps), first thing in the match.

import { TICK_RATE } from '../sim/fixed';
import { OFFER_LIST, PHASE_PLAY, unitCap } from '../sim/rules';
import { fmtTime, reliefSteps } from './campaignUi';
import type { Game } from './game';
import { T } from '../shared/i18n';

// Bit 1 was the waves' hint, retired with the waves (D148): old saves have it set, so it is not reused.
export const HINT_SIEGE = 2, HINT_MYSTERY = 4, HINT_CAP = 8, HINT_MINE = 16, HINT_TIME = 32;
/** The relief's line: a bit outside what the save keeps (save.ts bits), never written to it. */
const HINT_RELIEF = 1 << 30;
const HINT_SECS = 6;
const HINT_GAP = 3;
/** The time limit is said this far into the match: after the opening's first cards, while there is
 *  all of it left to plan with. */
const TIME_AT = 15 * TICK_RATE;
/** ...and until half the match is gone: told any later, "this map is limited to 8:00" is news the
 *  clock in the top bar has long given, and in the last seconds it only gets in the way. */
const TIME_UNTIL = 0.5;
/** The siege hint comes this long before the siege. */
const SIEGE_LEAD = 20 * TICK_RATE;

export class Hints {
  private bit = 0;
  private t = 0;
  private gap = 0;
  /** The relief's line has been said this match. */
  private eased = false;

  reset(): void {
    this.bit = 0;
    this.t = 0;
    this.gap = 0;
    this.eased = false;
  }

  /** Once a frame while a solo match runs. */
  update(g: Game, dt: number): void {
    const R = g.renderer, eng = g.eng;
    if (g.mode !== 'solo' || g.tut || g.state !== 'match' || eng.phase !== PHASE_PLAY) {
      if (this.bit) R.hint = null;
      this.bit = 0;
      // the tutorial's pill is the same pill: a hint waits a moment after its last line
      if (g.tut) this.gap = HINT_GAP;
      return;
    }
    if (this.bit) {
      this.t -= dt;
      if (this.t > 0) return;
      R.hint = null;
      // read through: only now is it never said again
      if (this.bit !== HINT_RELIEF) {
        g.save.hints |= this.bit;
        g.persist();
      }
      this.bit = 0;
      this.gap = HINT_GAP;
    }
    if (this.gap > 0) {
      this.gap -= dt;
      return;
    }
    const due = this.due(g);
    if (!due) return;
    this.bit = due.bit;
    if (due.bit === HINT_RELIEF) this.eased = true;
    this.t = HINT_SECS;
    R.hint = due.text;
  }

  /** The first hint not shown yet whose moment has come. */
  private due(g: Game): { bit: number; text: string } | null {
    const seen = g.save.hints, eng = g.eng, me = eng.team[g.localTeam]!, el = eng.elapsed();
    if (!this.eased && reliefSteps(g.save, g.match)) return { bit: HINT_RELIEF, text: T('hint_relief') };
    // the first stage: the tutorial's lessons only (see the head of this file)
    const first = g.match.kind === 'stage' && g.match.id === 0;
    if (!(seen & HINT_MINE) && me.built.mine === 0 && me.offers.some((oi) => oi >= 0 && OFFER_LIST[oi]!.kind === 'mine')) return { bit: HINT_MINE, text: T('hint_mine') };
    if (!first && !(seen & HINT_TIME) && el >= TIME_AT && el < eng.limitAt * TIME_UNTIL) return { bit: HINT_TIME, text: T('hint_time', { t: fmtTime(Math.round(eng.limitAt / TICK_RATE)) }) };
    if (!first && !(seen & HINT_MYSTERY) && me.offers.some((oi) => oi >= 0 && OFFER_LIST[oi]!.kind === 'mystery')) return { bit: HINT_MYSTERY, text: T('hint_mystery') };
    if (!(seen & HINT_SIEGE) && el >= eng.siegeAt - SIEGE_LEAD && el < eng.siegeAt) {
      return { bit: HINT_SIEGE, text: T('hint_siege', { t: fmtTime(Math.round(eng.siegeAt / TICK_RATE)) }) };
    }
    if (!(seen & HINT_CAP) && me.units >= unitCap(el, eng.siegeAt)) return { bit: HINT_CAP, text: T('hint_cap', { n: unitCap(el, eng.siegeAt) }) };
    return null;
  }
}
