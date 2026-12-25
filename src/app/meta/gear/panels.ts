// The gear's panels, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./gearScreens'), 'gear');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  gear: () => chunk.panel((m) => new m.GearPanel(deps)),
  'gear.forge': () => chunk.panel((m) => new m.ForgePanel(deps)),
  'gear.reroll': () => chunk.panel((m) => new m.RerollPanel(deps)),
});
export default panels;
