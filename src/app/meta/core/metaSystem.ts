// What a system tells the rest of the game; everything it does beyond that (its actions, its
// panel) is its own. All of it is optional: an empty system is a whole one. contribute, perks, dots,
// arrives and greets are pure readings of the save they are handed: they change nothing, look at no clock of
// their own and may be called at any time, for a save that is not the player's too (previews).

import type { Save } from '../../save';
import type { PanelId } from '../ui/panelList';
import type { LoadoutDraft } from './loadoutDraft';
import type { Moment } from './metaClock';
import type { MetaMode } from './metaMode';
import type { Perks } from './perks';
import type { Reward } from './reward';
import type { SystemId } from './systems';

export interface MetaSystem {
  readonly id: SystemId;
  /** Once a page, after every system is made: subscribe to the bus here, register products here. */
  start?(): void;
  /** Adds the system's numbers to the setup a match is played with (loadoutDraft.ts). Asked only
   *  while the system is open and only for the modes the player's build goes into. */
  contribute?(save: Save, draft: LoadoutDraft, mode: MetaMode): void;
  /** Adds what the system makes better outside the matches (perks.ts). */
  perks?(save: Save, perks: Perks): void;
  /** How many things wait to be done or taken here (the red dot; 0: none). `now` is today: what is
   *  stored for another day counts as not begun. */
  dots?(save: Save, now: Moment): number;
  /** What a reward comes as for the player of `save`: itself, or what it is changed into (the cards
   *  of a troop at its top level are crowns). The wallet asks before each one goes in. */
  arrives?(save: Save, r: Reward): Reward;
  /** The panel that wants to come up by itself as the player is back on the home page; null: none.
   *  One comes up each time (MetaRegistry.greets), and it is not asked again until the next time
   *  the home comes up: the panel notes in the save that it was seen, or it returns for ever. */
  greets?(save: Save, now: Moment): PanelId | null;
}
