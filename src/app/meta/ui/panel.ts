// What a panel is, for the shell: something that fills a frame, and that is told when it is gone. It
// gets everything it needs of the shell through `ctx`, and everything it needs of the game (save,
// wallet, clock) through its own constructor (docs/meta/contract-0.md).

import type { Cue } from '../../audio';
import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import type { ButtonOpts } from './MetaButton';
import type { IconName } from './iconList';
import type { PanelId } from './panelList';
import type { Rarity } from './words';

export interface ConfirmOpts {
  title: string;
  text: string;
  /** The word on the button; "OK" without. */
  ok?: string;
  price?: ButtonOpts['price'];
}

/** What the small card about a thing says. */
export interface InfoOpts {
  icon: IconName;
  name: string;
  rarity?: Rarity;
  text?: string;
  /** How many the player holds. */
  owned?: number;
  /** Where it comes from; with `onSource` a button goes there. */
  source?: string;
  onSource?: () => void;
}

/** What the shell does for whoever has a panel up. */
export interface PanelHost {
  open(id: PanelId, arg?: unknown): void;
  toast(text: string, icon?: IconName): void;
  /** Asks first; true for yes. A way back or a tap beside the card is a no. */
  confirm(o: ConfirmOpts): Promise<boolean>;
  /** Shows what was given (it must already be in the save) and is done when the player has seen it. */
  gain(rewards: readonly Reward[], title?: string): Promise<void>;
  info(what: Reward | InfoOpts): void;
  sound(cue: Cue, vol?: number): void;
}

export interface PanelCtx extends PanelHost {
  readonly id: string;
  /** Where the content goes; it scrolls when it is taller than the screen. */
  readonly body: HTMLElement;
  /** Under it and always in sight: the main button, the tabs. Empty, it takes no room. */
  readonly foot: HTMLElement;
  /** Right of the title: the currencies this panel spends. Not on a page, which has the top bar. */
  readonly head: HTMLElement;
  /** Closes this panel (nothing on a page). */
  close(): void;
  /** This panel is still up: to be asked after every `await`. */
  readonly alive: boolean;
}

export interface MetaPanel {
  /** The title; the system's name without. Asked again when the language changes. */
  title?(): string;
  /** Fills `ctx.body` (and head, foot). Called again on a clean frame when the language changes. */
  build(ctx: PanelCtx, arg?: unknown): void;
  /** The panel is on the screen and can be measured: scroll to a row, start a turn. */
  shown?(): void;
  /** A page only: every few seconds while the home is up, for what comes with the time and no event
   *  says. The home has one timer for the page and its own bars (HomeScreen.ts). */
  tick?(): void;
  /** Its frame is about to go, or to be built anew: stop timers, let go of listeners. */
  drop?(): void;
}

/** Makes a panel each time it is opened. It may come later: a system can keep a large panel in a
 *  chunk of its own (`() => import('./BigPanel').then((m) => new m.BigPanel(save))`). */
export type PanelMaker = () => MetaPanel | Promise<MetaPanel>;
/** What a system's panels.ts exports: its panels by id, given what every system is (metaDeps.ts). */
export type PanelSet = (deps: MetaDeps) => Partial<Record<PanelId, PanelMaker>>;
