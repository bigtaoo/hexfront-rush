// The relics' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { RelicPanel } from './RelicPanel';
import { RelicsPage } from './RelicsPage';

const panels: PanelSet = (deps) => ({
  relics: () => new RelicsPage(deps),
  'relics.page': () => new RelicPanel(deps),
});
export default panels;
