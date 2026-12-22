// The talents' panel, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { TalentPanel } from './TalentPanel';

const panels: PanelSet = (deps) => ({ talent: () => new TalentPanel(deps) });
export default panels;
