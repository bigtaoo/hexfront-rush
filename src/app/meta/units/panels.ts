// The troops' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { UnitPanel } from './UnitPanel';
import { UnitsPage } from './UnitsPage';

const panels: PanelSet = (deps) => ({
  units: () => new UnitsPage(deps),
  'units.page': () => new UnitPanel(deps),
});
export default panels;
