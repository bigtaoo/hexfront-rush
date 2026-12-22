// The cart's picture by how far it is loaded, for its panel and for the home page (`home`).

import { iconUrl } from '../ui/MetaIcon';
import type { IconName } from '../ui/iconList';

/** From this much on something can be seen in it. */
const SEEN = 1 / 8;

/** The picture's name; the entrance's small one while the large ones are not drawn yet. */
export function cartIcon(load: { ratio: number; full: boolean }): IconName {
  const name = load.full ? 'cart_full' : load.ratio >= SEEN ? 'cart_half' : 'cart_empty';
  return iconUrl(name) ? name : 'in_idle';
}
