// The recruits' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { OddsPanel } from './OddsPanel';
import { RecruitPanel } from './RecruitPanel';

const panels: PanelSet = (deps) => ({
  recruit: () => new RecruitPanel(deps),
  'recruit.odds': () => new OddsPanel(deps),
});
export default panels;
