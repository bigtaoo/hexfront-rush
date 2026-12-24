// The season pass's panels, found by the shell (ui/PanelBook.ts).

import { lazy } from '../../lazy';
import type { PanelSet } from '../ui/panel';

const panels: PanelSet = (deps) => ({
  pass: () => lazy(() => import('./PassPage'), 'pass').then((m) => new m.PassPage(deps)),
  'pass.fund': () => lazy(() => import('./FundPage'), 'pass').then((m) => new m.FundPage(deps, 'growth')),
  'pass.rankfund': () => lazy(() => import('./FundPage'), 'pass').then((m) => new m.FundPage(deps, 'tier')),
  'pass.season': () => lazy(() => import('./SeasonPage'), 'pass').then((m) => new m.SeasonPage(deps)),
});
export default panels;
