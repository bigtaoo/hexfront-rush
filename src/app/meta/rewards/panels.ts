// The results' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { BoardPanel } from './BoardPanel';
import { FlipPanel } from './FlipPanel';

const panels: PanelSet = (deps) => ({
  'rewards.flip': () => new FlipPanel(deps),
  'rewards.board': () => new BoardPanel(deps),
});
export default panels;
