// Every panel of the five releases, named before it is written, so no session adds to a list another
// one is adding to: a session writes its panels in its own directory's panels.ts (PanelBook.ts) under
// the ids it finds here. One nobody has written yet opens as a sign that says so.

import type { SystemId } from '../core/systems';

/** page: between the top bar and the page bar. full: over the whole screen, with a way back.
 *  dialog: a card over what was there. */
export type Layout = 'page' | 'full' | 'dialog';

const panels = {
  // release 1
  units: 'page', // the troops and what they need
  'units.page': 'full', // one troop: level, breakthrough
  city: 'page', // the four buildings
  'city.building': 'full', // one building
  recruit: 'full',
  'recruit.odds': 'dialog', // the odds, spelled out
  idle: 'dialog', // the mine cart
  'rewards.flip': 'dialog', // the three cards after a match
  'rewards.board': 'dialog', // what each troop did in the match
  commander: 'full', // the profile: level, road, career
  'commander.frames': 'dialog', // the avatar frames, one to wear
  'commander.welcome': 'dialog', // an old player's welcome with what their stars were worth
  home: 'page',
  'home.adventure': 'page',
  'home.career': 'full',
  // release 2
  arena: 'full',
  'arena.match': 'dialog', // looking for a rival
  'arena.vs': 'dialog', // the two sides before the match
  'arena.road': 'full', // the tiers and what each gives
  'arena.season': 'dialog', // the season is over: tier kept, chest
  'arena.board': 'full',
  exped: 'full',
  'exped.buffs': 'dialog', // three cards, one to keep
  'exped.shop': 'full',
  tasks: 'full',
  'tasks.checkin': 'dialog',
  'tasks.achievements': 'full',
  // release 3
  shop: 'page',
  'shop.first': 'dialog',
  'shop.month': 'dialog',
  'shop.offer': 'dialog',
  'shop.noads': 'dialog',
  pass: 'full',
  'pass.fund': 'full',
  'pass.rankfund': 'full',
  'pass.season': 'full',
  // release 4
  relics: 'full',
  'relics.page': 'dialog',
  talent: 'full',
  ascend: 'dialog', // stars for a troop at its level cap
  elite: 'full',
  // release 5
  gear: 'full',
  'gear.forge': 'dialog',
  'gear.reroll': 'dialog',
  mounts: 'full',
  'mounts.eggs': 'dialog',
  skins: 'full',
  'skins.page': 'dialog',
  'skins.sets': 'full',
} as const satisfies Record<string, Layout>;

export type PanelId = keyof typeof panels;
export const PANELS: Readonly<Record<PanelId, Layout>> = panels;
export const PANEL_IDS = Object.keys(panels) as readonly PanelId[];

/** The system a panel belongs to: what its id begins with. */
export const panelSystem = (id: PanelId): SystemId => id.split('.')[0] as SystemId;

export const PAGES = ['shop', 'units', 'battle', 'city', 'adventure'] as const;
export type PageId = (typeof PAGES)[number];
/** The panel each page of the bar shows. */
export const PAGE_PANEL: Readonly<Record<PageId, PanelId>> = {
  shop: 'shop',
  units: 'units',
  battle: 'home',
  city: 'city',
  adventure: 'home.adventure',
};
