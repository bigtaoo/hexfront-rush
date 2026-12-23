// The one-time guides: what is pointed at the first time it shows, in the order of their worth. The
// next phases' entries are lines of this table (docs/meta/home.md, "Guides").

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { M } from '../ui/MetaLang';
import type { PanelId } from '../ui/panelList';

/** What the guides go by. */
export interface GuideFacts {
  readonly hub: MetaHub;
  /** The troop to be raised first, -1 while none can be. */
  readonly unit: number;
}

export interface GuideStep {
  /** In MetaState.seen once it was shown. */
  readonly key: `home.${string}`;
  /** The page or panel it is shown on. */
  readonly on: PanelId;
  due(now: GuideFacts): boolean;
  /** The thing it points at, in the meta screens' host. */
  find(host: HTMLElement, now: GuideFacts): HTMLElement | null;
  say(): string;
}

const page = (id: string) => (host: HTMLElement): HTMLElement | null => host.querySelector<HTMLElement>(`.m-page[data-page="${id}"]`);
const entry = (id: PanelId) => (host: HTMLElement): HTMLElement | null => host.querySelector<HTMLElement>(`.m-entry[data-entry="${id}"]`);
const opened = (sys: SystemId) => ({ hub }: GuideFacts): boolean => hub.gate.open(sys);

export const GUIDE_STEPS: readonly GuideStep[] = [
  // not before there is a troop to raise: it led to a page with nothing to do
  { key: 'home.units', on: 'home', due: ({ unit }) => unit >= 0, find: page('units'), say: () => M('home.guideUnits') },
  { key: 'home.city', on: 'home', due: opened('city'), find: page('city'), say: () => M('home.guideCity') },
  { key: 'home.idle', on: 'home', due: opened('idle'), find: entry('idle'), say: () => M('home.guideIdle') },
  { key: 'home.recruit', on: 'home', due: opened('recruit'), find: entry('recruit'), say: () => M('home.guideRecruit') },
  { key: 'home.adventure', on: 'home', due: ({ hub }) => hub.save.tutorialDone, find: page('adventure'), say: () => M('home.guideAdventure') },
  // where the first of them led: the troop, and its button
  { key: 'home.raise', on: 'units', due: ({ unit }) => unit >= 0, find: (host, { unit }) => host.querySelectorAll<HTMLElement>('.m-stage .m-cell')[unit] ?? null, say: () => M('home.guideRaise') },
  { key: 'home.raiseNow', on: 'units.page', due: ({ unit }) => unit >= 0, find: (host) => host.querySelector<HTMLElement>('.m-layer:not(.page) .m-foot .btn:not(:disabled)'), say: () => M('home.guideRaiseNow') },
];
