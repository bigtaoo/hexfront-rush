// The middle of the battle page. There are two of them, and the gate says which: the campaign's
// chapter until the arena opens, the arena's tier from then on (META-PLAN.md section 8). Each brings
// the page's main button with it, since what "play" means changes with the picture over it.

import type { ButtonOpts } from '../ui/MetaButton';

export interface HomeCentre {
  readonly el: HTMLElement;
  /** Says how it stands now; the nodes stay. */
  draw(): void;
  /** The page's main button. */
  main(): ButtonOpts;
  /** A second one beside it, where there is another thing to go on with. */
  second(): ButtonOpts | null;
}
