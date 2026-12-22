// The arena's panels, found by the shell (ui/PanelBook.ts).

import type { PanelSet } from '../ui/panel';
import { ArenaPage } from './ArenaPage';
import { BoardPage } from './BoardPage';
import { MatchPanel } from './MatchPanel';
import { RoadPage } from './RoadPage';
import { SeasonPanel } from './SeasonPanel';
import { VersusPanel } from './VersusPanel';

const panels: PanelSet = (deps) => ({
  arena: () => new ArenaPage(deps),
  'arena.match': () => new MatchPanel(deps),
  'arena.vs': () => new VersusPanel(deps),
  'arena.road': () => new RoadPage(deps),
  'arena.board': () => new BoardPage(deps),
  'arena.season': () => new SeasonPanel(deps),
});
export default panels;
