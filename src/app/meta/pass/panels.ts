// The season pass's panels, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./passScreens'), 'pass');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  pass: () => chunk.panel((m) => new m.PassPage(deps)),
  'pass.fund': () => chunk.panel((m) => new m.FundPage(deps, 'growth')),
  'pass.rankfund': () => chunk.panel((m) => new m.FundPage(deps, 'tier')),
  'pass.season': () => chunk.panel((m) => new m.SeasonPage(deps)),
});
export default panels;
