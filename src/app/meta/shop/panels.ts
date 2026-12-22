// The shop's page and its pop-ups (ui/PanelBook.ts finds this file).

import type { PanelSet } from '../ui/panel';
import { FirstPanel } from './FirstPanel';
import { MonthPanel } from './MonthPanel';
import { NoAdsPanel } from './NoAdsPanel';
import { OfferPanel } from './OfferPanel';
import { ShopPage } from './ShopPage';

const panels: PanelSet = (deps) => ({
  shop: () => new ShopPage(deps),
  'shop.first': () => new FirstPanel(deps),
  'shop.month': () => new MonthPanel(deps),
  'shop.offer': () => new OfferPanel(deps),
  'shop.noads': () => new NoAdsPanel(deps),
});

export default panels;
