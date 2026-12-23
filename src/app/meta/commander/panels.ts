// The commander's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { CommanderPage } from './CommanderPage';
import { FramesPanel } from './FramesPanel';
import { WelcomePanel } from './WelcomePanel';

const panels: PanelSet = (deps) => ({
  commander: () => new CommanderPage(deps),
  'commander.frames': () => new FramesPanel(deps),
  'commander.welcome': () => new WelcomePanel(deps),
});
export default panels;
