// The skins' panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { SetsPage } from './SetsPage';
import { SkinPanel } from './SkinPanel';
import { SkinsPage } from './SkinsPage';

const panels: PanelSet = (deps) => ({
  skins: () => new SkinsPage(deps),
  'skins.page': () => new SkinPanel(deps),
  'skins.sets': () => new SetsPage(deps),
});
export default panels;
