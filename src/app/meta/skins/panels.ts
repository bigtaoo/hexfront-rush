// The skins' panels, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./skinsScreens'), 'skins');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  skins: () => chunk.panel((m) => new m.SkinsPage(deps)),
  'skins.page': () => chunk.panel((m) => new m.SkinPanel(deps)),
  'skins.sets': () => chunk.panel((m) => new m.SetsPage(deps)),
});
export default panels;
