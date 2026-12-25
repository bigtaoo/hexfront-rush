// The mounts' panels, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./mountsScreens'), 'mounts');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  mounts: () => chunk.panel((m) => new m.MountsPanel(deps)),
  'mounts.eggs': () => chunk.panel((m) => new m.NestPanel(deps)),
});
export default panels;
