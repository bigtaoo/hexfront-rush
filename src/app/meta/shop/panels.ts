// The shop's page and its pop-ups, found by the shell: ui/PanelBook.ts. A chunk of their own (D678).

import { LazyPanels, type PanelPart } from '../ui/LazyPanels';
import type { PanelSet } from '../ui/panel';

const chunk = new LazyPanels(() => import('./shopScreens'), 'shop');
/** What the home fetches ahead. */
export const parts: readonly PanelPart[] = [chunk];

const panels: PanelSet = (deps) => ({
  shop: () => chunk.panel((m) => new m.ShopPage(deps)),
  'shop.first': () => chunk.panel((m) => new m.FirstPanel(deps)),
  'shop.month': () => chunk.panel((m) => new m.MonthPanel(deps)),
  'shop.offer': () => chunk.panel((m) => new m.OfferPanel(deps)),
  'shop.noads': () => chunk.panel((m) => new m.NoAdsPanel(deps)),
});
export default panels;
