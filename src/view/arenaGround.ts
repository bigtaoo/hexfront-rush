// The arena's six grounds, one a big tier (META-PLAN.md 6.1): the three themes, each in a skin of
// its own and once more in another light. Only colours: the map, the obstacles and the rules are the
// theme's, so nothing here can touch a match.
//
// Which ground a match is on has to reach the picture wherever it is drawn: in the match, behind the
// results, in a replay read back from a file by a page that knows nothing of the player's tier. The
// one number all of these have is the seed, so the arena's seeds carry it. No other match has a seed
// from 2^31 up: the page draws them below 1e9, the daily's end below 1e9 (campaign.ts), the relay's
// below 2^31 (server/room.ts). The sim takes any 32-bit seed and never looks at what it means.

import type { ThemeKey } from '../sim/map';
import { SKINS, skinFor, type MapSkin } from './skins';

const FROM = 0x80000000;
/** How many plain numbers fit above FROM once the ground is written in. */
const ROOM = Math.floor(FROM / 6);

/** Bronze to king. The first three are skins every match can wear; the last three are the arena's
 *  own, each as far from its theme's skins as the pieces standing on it allow. */
const plain = (key: string): MapSkin => SKINS.find((s) => s.key === key)!;
export const ARENA_SKINS: readonly MapSkin[] = [
  plain('meadow-spring'),
  plain('desert-oasis'),
  plain('snow-glacier'),
  {
    // platinum: the woods in late autumn, bronze-green ground under the same dark crowns
    key: 'arena-harvest', theme: 'meadow',
    top: [['#8b7f47', '#897d46'], ['#80753f', '#7e733e'], ['#746a37', '#726836']],
    grid: '#6c6232', side: '#4d4522', bg: '#2a2614', water: ['#6fa38c', '#456f5d'],
  },
  {
    // diamond: snow at first light
    key: 'arena-dawn', theme: 'snow',
    top: [['#ecd9d5', '#ead7d3'], ['#e3cfcb', '#e1cdc9'], ['#d9c4c1', '#d7c2bf']],
    grid: '#cbb4b1', side: '#97827f', bg: '#51433f', water: ['#6aa39a', '#406b64'],
  },
  {
    // king: the desert after sunset
    key: 'arena-dusk', theme: 'desert',
    top: [['#8f6573', '#8d6371'], ['#845b69', '#825967'], ['#78515f', '#764f5d']],
    grid: '#6f4a57', side: '#4c303b', bg: '#291a21', water: ['#5e9a90', '#38655e'],
  },
];

/** The arena ground a seed was made for; -1: a seed of any other match. */
export const arenaGround = (seed: number): number => (seed >= FROM ? (seed - FROM) % 6 : -1);

/** The seed of an arena match on ground `n`, out of any seed. */
export const arenaSeed = (n: number, seed: number): number => FROM + (Math.abs(Math.floor(seed)) % ROOM) * 6 + n;

/** The theme ground `n` belongs to. */
export const arenaTheme = (n: number): ThemeKey => ARENA_SKINS[n]!.theme;

/** What a match's ground wears: its arena ground, or one of its theme's skins. A map of another theme
 *  than the ground's (nobody drew the seed for it) wears its own theme's. */
export function groundSkin(theme: ThemeKey, seed: number): MapSkin {
  const own = ARENA_SKINS[arenaGround(seed)];
  return own?.theme === theme ? own : skinFor(theme, seed);
}
