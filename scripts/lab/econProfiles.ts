// The players the economy is simulated with: how much one plays (two of them) and how one pays
// (three). Every number is an assumption, not a measurement: docs/meta/econ.md lists them.

export interface Activity {
  key: 'light' | 'normal' | 'grind' | 'online';
  name: string;
  /** Matches on the first day and on every later one, each strayed by up to `stray` either way. */
  first: number; daily: number; stray: number;
  /** The hours of the day they come in at (the mine cart is emptied at each). */
  logins: readonly number[];
  /** Rewarded ads they watch a day, of the seven there are. */
  ads: number;
  /** Percent of the days they do not come at all (never the first). */
  skip: number;
  /** Campaign matches they start a day at most, once there is something else to play. */
  campaign: number;
  /** Percent of the days they start the expedition on. */
  exped: number;
  /** The one campaign stage they play and nothing else; left out: everything there is. */
  only?: number;
  /** Online matches a day on top of the others, given up by one of the two after a minute. */
  online: number;
}

export const ACTIVITIES: readonly Activity[] = [
  { key: 'light', name: '轻度', first: 8, daily: 4, stray: 1, logins: [20], ads: 1, skip: 25, campaign: 1, exped: 40, online: 0 },
  { key: 'normal', name: '正常', first: 14, daily: 10, stray: 3, logins: [8, 20], ads: 4, skip: 5, campaign: 3, exped: 90, online: 0 },
];
const [, NORMAL] = ACTIVITIES;
/** Who looks for the cheapest way: as active as the normal one, but only ever on 1-1, or with twenty
 *  matches a day against a second device that gives up. Free players both (`npm run econ`). */
export const SHORTCUTS: readonly Activity[] = [
  { ...NORMAL!, key: 'grind', name: '只刷 1-1', only: 0 },
  { ...NORMAL!, key: 'online', name: '另加联机对刷 20 局', online: 20 },
];

export interface Spender {
  key: 'free' | 'card' | 'whale';
  name: string;
  /** The month card, renewed whenever it runs out. */
  card: boolean;
  /** The first pack, the two funds, the season's supreme pass, every limited offer as it comes. */
  all: boolean;
  /** How many of each of the shop's daily gem trades they take, when they need them. */
  trades: number;
  /** US cents of gem packs a month (largest first; every pack's doubled first purchase is used). */
  packs: number;
}

export const SPENDERS: readonly Spender[] = [
  { key: 'free', name: '免费', card: false, all: false, trades: 0, packs: 0 },
  { key: 'card', name: '月卡', card: true, all: false, trades: 1, packs: 0 },
  { key: 'whale', name: '重氪', card: true, all: true, trades: 3, packs: 10000 },
];

export interface SimOptions {
  seed: number;
  days: number;
  /** META_LEVEL: which systems there are. */
  release: number;
  activity: Activity;
  spender: Spender;
  /** The player's own play as a factor on their power (1: as good as the AI they meet). */
  skill: number;
  /** Days they are away: from, to (the last one away); none when from is 0. */
  away: readonly [number, number];
}
