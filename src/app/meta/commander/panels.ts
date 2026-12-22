// The commander's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { CommanderPage } from './CommanderPage';
import { WelcomePanel } from './WelcomePanel';

const panels: PanelSet = (deps) => ({
  commander: () => new CommanderPage(deps),
  'commander.welcome': () => new WelcomePanel(deps),
});
export default panels;
