// What stands at the two sides of the battle page, top to bottom, and when. An entry is there once
// its system is open to the player and its panel is in the book (PanelBook.ts): a system that comes
// in later shows by itself, and nothing leads to an empty panel.

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { cartIcon } from '../idle/cartIcon';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import type { PanelId } from '../ui/panelList';

export interface HomeEntry {
  readonly sys: SystemId;
  readonly panel: PanelId;
  readonly icon: (hub: MetaHub) => IconName;
  readonly label: () => string;
  /** More that has to be so, or it is not there. */
  readonly when?: (hub: MetaHub) => boolean;
  /** The moment it runs out, in the clock's ms: a countdown stands in the label's place. */
  readonly until?: (hub: MetaHub) => number;
  /** Its red dot; the system's own when left out. */
  readonly dot?: (hub: MetaHub) => boolean | number;
}

/** What is for sale asks the till first: where the host sells nothing it is not
 *  there, and the first pack not before the host has named its price. The pass is
 *  for everyone, its free row included, and asks nothing. Only what waits to be taken has a dot, and
 *  the supply offer until it was looked at: it never comes up by itself (D643). */
export const LEFT: readonly HomeEntry[] = [
  {
    sys: 'shop', panel: 'shop.first', icon: () => 'in_first', label: () => M('home.first'),
    when: (hub) => hub.till.priced('first_pack') && !hub.save.meta.pay.first, dot: () => false,
  },
  { sys: 'pass', panel: 'pass', icon: () => 'in_pass', label: () => M('ui.sys.pass') },
  {
    sys: 'shop', panel: 'shop.offer', icon: () => 'in_offer', label: () => M('home.offer'),
    when: (hub) => hub.registry.get('shop').offers.ends(hub.clock.now()) > 0,
    until: (hub) => hub.registry.get('shop').offers.ends(hub.clock.now()),
    dot: (hub) => hub.registry.get('shop').offers.waits(hub.clock.moment()),
  },
  {
    sys: 'tasks', panel: 'tasks.checkin', icon: () => 'in_checkin', label: () => M('home.checkin'),
    // the tasks' dot counts it in: this is the part of it that is the day's check-in
    dot: (hub) => hub.dots('tasks') > 0 && hub.save.meta.checkin.day !== hub.clock.dayKey,
  },
];

export const RIGHT: readonly HomeEntry[] = [
  { sys: 'tasks', panel: 'tasks', icon: () => 'in_tasks', label: () => M('ui.sys.tasks') },
  { sys: 'idle', panel: 'idle', icon: (hub) => cartIcon(hub.registry.get('idle').load()), label: () => M('ui.sys.idle') },
  { sys: 'recruit', panel: 'recruit', icon: () => 'in_recruit', label: () => M('ui.sys.recruit') },
];
