// The mine cart's panel (ui/PanelBook.ts finds this file).

import type { PanelSet } from '../ui/panel';
import { IdlePanel } from './IdlePanel';

const panels: PanelSet = (deps) => ({
  idle: () => new IdlePanel(deps),
});

export default panels;
