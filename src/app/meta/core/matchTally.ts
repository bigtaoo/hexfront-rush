// The match as the tasks, the rewards and the pass want to hear of it: counted tick by tick for the
// player's side, said once when its result is up (the bus' `match`). Solo and online matches count;
// the menu's demo and a replay say nothing, and neither does a match left halfway.

import type { Engine } from '../../../sim/engine';
import { TICK_RATE } from '../../../sim/fixed';
import type { MatchResult } from '../../../sim/types';
import { goalsMet } from '../../campaign';
import { stageOf, type MatchKind } from '../../campaignUi';
import { FLIP_EVENTS } from '../../funnel';
import { tallyEvents } from '../../meta';
import { freshCodex, type Codex } from '../../metaSave';
import { wonMatch } from '../../outcome';
import type { MetaBus } from './metaBus';
import type { MetaGate } from './metaGate';
import type { MetaMode } from './metaMode';

/** What is read of the game. */
export interface MatchView {
  readonly eng: Engine;
  readonly mode: 'solo' | 'online' | 'demo' | 'watch';
  readonly match: MatchKind;
  readonly localTeam: number;
  /** The tutorial, while its match is on. */
  readonly tut: unknown;
  readonly stats: { taken(team: number): number; readonly eventsTotal: number };
}

export class MatchTally {
  /** The match being counted; a new engine starts the count afresh. */
  private eng: Engine | null = null;
  private mode: MetaMode = 'quick';
  private codex: Codex = freshCodex();
  private flips = 0;
  private said = false;

  constructor(private readonly gate: MetaGate, private readonly bus: MetaBus) {}

  /** After each of the sim's ticks (MatchLoop.simStep). */
  step(g: MatchView): void {
    if (!this.gate.on || (g.mode !== 'solo' && g.mode !== 'online')) return;
    const { eng, localTeam } = g;
    if (eng !== this.eng) {
      this.eng = eng;
      // read now: the tutorial is over before its match is
      this.mode = g.mode === 'online' ? 'online' : g.tut ? 'tutorial' : g.match.kind;
      this.codex = freshCodex();
      this.flips = 0;
      this.said = false;
    }
    if (!eng.events.length) return;
    tallyEvents(eng.events, localTeam, this.codex);
    for (const e of eng.events) if (e.team === localTeam && FLIP_EVENTS.has(e.type)) this.flips++;
  }

  /** The match's result is up and saved (Game.showResult): says it, once. */
  over(g: MatchView, res: MatchResult | null): void {
    if (!res || this.said || g.eng !== this.eng || (g.mode !== 'solo' && g.mode !== 'online')) return;
    this.said = true;
    const won = wonMatch(res.winner, g.localTeam);
    const secs = Math.floor(g.eng.elapsed() / TICK_RATE);
    const st = g.mode === 'solo' ? stageOf(g.match) : null, base = g.eng.remnants.castleOf(g.localTeam);
    this.bus.emit('match', {
      kind: g.match, mode: this.mode, won, secs, castle: base ? Math.ceil((100 * base.hp) / base.maxhp) : 0,
      goals: st ? goalsMet(won, g.stats.taken(g.localTeam), g.stats.eventsTotal, secs, st.par) : 0,
      flips: this.flips, units: this.codex.units, builds: this.codex.builds, events: this.codex.events,
    });
  }
}
