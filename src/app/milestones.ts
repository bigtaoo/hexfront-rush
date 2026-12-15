// A new player's first steps, said once in a player's life (D201): the first card they flip and the
// first match they win. Each is kept as a bit of Save.hints, the save's set of once-ever firsts (the
// first-time hints, hints.ts, use its low bits), so a reload or a later session does not say it again.
// A player whose save already holds a finished match (or a win) from before this was counted has
// had that first long ago: the bit is set, and nothing goes out.

import type { TrackData } from '../platform/types';
import type { Save } from './save';

/** Save.hints bits (save.ts keeps bits 0..29; hints.ts uses the low ones). */
export const MILESTONE_FLIP = 1 << 28;
export const MILESTONE_WIN = 1 << 29;

export class Milestones {
  constructor(
    private readonly save: Save,
    private readonly persist: () => void,
    private readonly send: (name: string, data: TrackData) => void,
  ) {}

  /** The player flipped a card in a match of theirs; `where` names the match and its second. */
  flip(where: TrackData): void {
    const s = this.save;
    if (s.hints & MILESTONE_FLIP) return;
    s.hints |= MILESTONE_FLIP;
    this.persist();
    if (s.wins + s.losses + s.draws > 0) return;
    this.send('first_flip', { ...where, session: s.sessions });
  }

  /** The player won a match (a tie counts, outcome.ts); the save already counts this win. */
  win(where: TrackData): void {
    const s = this.save;
    if (s.hints & MILESTONE_WIN) return;
    s.hints |= MILESTONE_WIN;
    this.persist();
    if (s.wins + s.draws > 1) return;
    this.send('first_win', { ...where, session: s.sessions, matches: s.wins + s.losses + s.draws });
  }
}
