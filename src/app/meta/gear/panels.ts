// The gear's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { ForgePanel } from './ForgePanel';
import { GearPanel } from './GearPanel';
import { RerollPanel } from './RerollPanel';

const panels: PanelSet = (deps) => ({
  gear: () => new GearPanel(deps),
  'gear.forge': () => new ForgePanel(deps),
  'gear.reroll': () => new RerollPanel(deps),
});
export default panels;
