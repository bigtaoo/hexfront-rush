// The tasks' panels (ui/PanelBook.ts finds this file).

import type { PanelSet } from '../ui/panel';
import { AchievementsPanel } from './AchievementsPanel';
import { CheckinPanel } from './CheckinPanel';
import { TasksPanel } from './TasksPanel';

const panels: PanelSet = (deps) => ({
  tasks: () => new TasksPanel(deps),
  'tasks.checkin': () => new CheckinPanel(deps),
  'tasks.achievements': () => new AchievementsPanel(deps),
});

export default panels;
