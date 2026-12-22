// The breakthrough's own panel, found by the shell (ui/PanelBook.ts). The rest of it is on the troops'
// screens (AscendBlock.ts, ClassStrip.ts).

import type { PanelSet } from '../ui/panel';
import { AscendPanel } from './AscendPanel';

const panels: PanelSet = (deps) => ({ ascend: () => new AscendPanel(deps) });
export default panels;
