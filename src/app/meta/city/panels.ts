// The city's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { BuildingPanel } from './BuildingPanel';
import { CityPage } from './CityPage';

const panels: PanelSet = (deps) => ({
  city: () => new CityPage(deps),
  'city.building': () => new BuildingPanel(deps),
});
export default panels;
