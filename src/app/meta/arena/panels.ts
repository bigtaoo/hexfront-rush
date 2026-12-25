// The arena's panels, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./arenaScreens'), 'arena');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  arena: () => chunk.panel((m) => new m.ArenaPage(deps)),
  'arena.match': () => chunk.panel((m) => new m.MatchPanel(deps)),
  'arena.vs': () => chunk.panel((m) => new m.VersusPanel(deps)),
  'arena.road': () => chunk.panel((m) => new m.RoadPage(deps)),
  'arena.board': () => chunk.panel((m) => new m.BoardPage(deps)),
  'arena.season': () => chunk.panel((m) => new m.SeasonPanel(deps)),
});
export default panels;
