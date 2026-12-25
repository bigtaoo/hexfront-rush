// Numbers, times and names as the meta screens write them: one place, so 12 300 crowns read the same
// in the shop, on a button and in a reward.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { i18n, T } from '../../../shared/i18n';
import { gearGrade, type Reward } from '../core/reward';
import { M } from './MetaLang';

/** A quality, as the game's troop cards have them. */
export type Rarity = 0 | 1 | 2 | 3;

export const rarityName = (r: Rarity): string => [T('r_common'), T('r_rare'), T('r_epic'), T('r_legendary')][r]!;

/** A number to a tenth as the player's language writes it: 12.4 or 12,4; whole ones as they are. */
export const decimal = (n: number): string =>
  Number.isInteger(n) ? String(n) : new Intl.NumberFormat(i18n.lang, { maximumFractionDigits: 1, useGrouping: false }).format(n);

/** The languages that put no space behind their full stop and their comma. */
const DENSE: ReadonlySet<string> = new Set(['zh', 'ja']);
/** Names in a row: "Militia, Slinger". */
export const listed = (names: readonly string[]): string => names.join(DENSE.has(i18n.lang) ? '、' : ', ');
/** Whole sentences one after the other. */
export const sentences = (...said: readonly string[]): string => said.join(DENSE.has(i18n.lang) ? '' : ' ');
/** Short facts on one line; a line that breaks keeps the dot at its end, never at its start. */
export const dotted = (facts: readonly string[]): string => facts.join('\u00a0· ');

const STEPS: ReadonlyArray<readonly [number, string]> = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
/** The largest number written out in full. */
const PLAIN = 9999;

/** A count in at most five signs: 9999, then 10K, 12.3K, 4.5M. Cut, never rounded up: a price that
 *  reads as what the player holds must be one they can pay. */
export function short(n: number): string {
  const a = Math.abs(Math.trunc(n));
  if (a <= PLAIN) return String(Math.trunc(n));
  const [size, sign] = STEPS.find(([s]) => a >= s)!;
  const whole = a / size;
  const cut = whole >= 100 ? Math.floor(whole) : Math.floor(whole * 10) / 10;
  return `${n < 0 ? '-' : ''}${decimal(cut)}${sign}`;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** Time left: 2d 4h, 4:05:09, 5:09. Rounded up to a whole second, so 0:00 is over and not before. */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  if (h >= 24) return M('ui.daysHours', { d: Math.floor(h / 24), h: h % 24 });
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** What a reward is called: a troop's card by the troop, the rest by its kind. A system with names of
 *  its own for its pieces (relics, gear) passes them to the component instead. */
export function rewardName(r: Pick<Reward, 'k' | 'id'>): string {
  const key = r.k === 'card' && r.id !== undefined ? UNIT_KEYS[r.id] : undefined;
  return key ? T(`u_${key}`) : M(`ui.good.${r.k}`);
}

/** The quality a reward shows in its edge: a troop card's is the troop's, a piece of gear's its grade;
 *  the rest have none of their own. */
export function rewardRarity(r: Pick<Reward, 'k' | 'id'>): Rarity | null {
  if (r.k === 'gear' && r.id !== undefined) return gearGrade(r.id);
  const key = (r.k === 'card' || r.k === 'breakcard') && r.id !== undefined ? UNIT_KEYS[r.id] : undefined;
  return key ? (UNITS[key].rarity as Rarity) : null;
}
