// The expedition's panels (ui/PanelBook.ts finds this file).

import type { PanelSet } from '../ui/panel';
import { BuffPanel } from './BuffPanel';
import { ExpedPanel } from './ExpedPanel';
import { ShopPanel } from './ShopPanel';

const panels: PanelSet = (deps) => ({
  exped: () => new ExpedPanel(deps),
  'exped.buffs': () => new BuffPanel(deps),
  'exped.shop': () => new ShopPanel(deps),
});

export default panels;
