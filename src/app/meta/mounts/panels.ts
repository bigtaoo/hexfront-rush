// The mounts' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { MountsPanel } from './MountsPanel';
import { NestPanel } from './NestPanel';

const panels: PanelSet = (deps) => ({
  mounts: () => new MountsPanel(deps),
  'mounts.eggs': () => new NestPanel(deps),
});
export default panels;
