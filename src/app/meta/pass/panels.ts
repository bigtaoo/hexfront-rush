// The season pass's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';

const panels: PanelSet = (deps) => ({
  pass: () => import('./PassPage').then((m) => new m.PassPage(deps)),
  'pass.fund': () => import('./FundPage').then((m) => new m.FundPage(deps, 'growth')),
  'pass.rankfund': () => import('./FundPage').then((m) => new m.FundPage(deps, 'tier')),
  'pass.season': () => import('./SeasonPage').then((m) => new m.SeasonPage(deps)),
});
export default panels;
