// The skins and the pieces of a save, read: what is owned, how far, what it gives. It changes
// nothing (skins.ts does), and asks for nothing but the save, so the pass can read it too.

import type { Save } from '../../save';
import { SKINS_ECONOMY as E, type SkinFrom, type SkinRow, type SkinStat } from '../core/economy/skins';
import type { LoadoutDraft } from '../core/loadoutDraft';
import { PIECES_N, SKINS_N } from '../core/reward';

const upTo = (n: number): readonly number[] => Array.from({ length: n }, (_, i) => i);

/** The castles' names, 0 to 5: their words here, and their pictures on the board (view/castleSkins.ts). */
export const CASTLES = ['autumn', 'winter', 'harvest', 'dragon', 'ruins', 'royal'] as const;
export const FLAGS = ['oak', 'wolf', 'sun', 'crown'] as const;
export type CastleName = (typeof CASTLES)[number];
export type SkinName = CastleName | (typeof FLAGS)[number];
/** The two things there are to wear, one of each at a time; the save's own names. */
export type SkinKind = 'castle' | 'flag';

export const SKIN_IDS = upTo(SKINS_N);
export const PIECE_IDS = upTo(PIECES_N);
export const SET_IDS = upTo(E.sets.length);

export const kindOf = (id: number): SkinKind => (id < CASTLES.length ? 'castle' : 'flag');
export const idsOf = (kind: SkinKind): readonly number[] => SKIN_IDS.filter((id) => kindOf(id) === kind);
export const nameOf = (id: number): SkinName => [...CASTLES, ...FLAGS][id]!;
export const rowOf = (id: number): SkinRow => E.list[id]!;

/** The stars of skin `id`, 0: not owned. Whatever is stored above the top counts as the top. */
export const starsOf = ({ meta: { skins } }: Save, id: number): number => Math.min(E.starMax, skins.stars[id] ?? 0);
/** Copies that wait to be made a star of. */
export const spareOf = ({ meta: { skins } }: Save, id: number): number => skins.spare[id] ?? 0;
/** No star is left that one more copy could become. */
export const isFull = (save: Save, id: number): boolean => starsOf(save, id) + spareOf(save, id) >= E.starMax;
/** What skin `id` gives with so many stars, in percent; 0 with none. */
export const pctOf = (id: number, stars: number): number => rowOf(id).pct[stars - 1] ?? 0;

/** The skin the paid pass of a season ends in. */
export function passSkin(season: number): number {
  const turn = ((season % E.passTurns) + E.passTurns) % E.passTurns;
  return E.list.findIndex(({ from }) => from.by === 'pass' && from.turn === turn);
}

/** In how many seasons from `season` on the pass ends in skin `id`; 0: in this one. */
export const passIn = (id: number, season: number): number => upTo(E.passTurns).find((n) => passSkin(season + n) === id) ?? 0;

/** Skins the arena's road gives, each with the small tier it is on. */
export const ROAD: ReadonlyArray<{ readonly id: number; readonly rank: number }> = SKIN_IDS.flatMap((id) => {
  const from: SkinFrom = rowOf(id).from;
  return from.by === 'arena' ? [{ id, rank: from.rank }] : [];
});

export const setOf = (piece: number): number => Math.floor(piece / E.setSize);
export const piecesOf = (set: number): readonly number[] => PIECE_IDS.filter((p) => setOf(p) === set);
export const hasPiece = ({ meta: { pieces } }: Save, id: number): boolean => (pieces[id] ?? 0) > 0;
export const isWhole = (save: Save, set: number): boolean => piecesOf(set).every((p) => hasPiece(save, p));
/** How many of piece `id` there are past the one that lies in the cabinet. */
export const sparePiece = ({ meta: { pieces } }: Save, id: number): number => Math.max(0, (pieces[id] ?? 0) - 1);
export const sparePieces = (save: Save): number => PIECE_IDS.reduce((n, id) => n + sparePiece(save, id), 0);

/** Everything the skins and the sets of `save` give, added up by what it raises. */
export function sumOf(save: Save): Partial<Record<SkinStat, number>> {
  const out: Partial<Record<SkinStat, number>> = {};
  const add = (stat: SkinStat, n: number): void => {
    if (n > 0) out[stat] = (out[stat] ?? 0) + n;
  };
  for (const id of SKIN_IDS) add(rowOf(id).stat, pctOf(id, starsOf(save, id)));
  for (const set of SET_IDS) if (isWhole(save, set)) add(E.sets[set]!.stat, E.sets[set]!.pct);
  return out;
}

/** How each stat goes into a match's setup. */
export const APPLY: Readonly<Record<SkinStat, (d: LoadoutDraft, n: number) => void>> = {
  hp: (d, n) => void d.all(n, 0),
  atk: (d, n) => void d.all(0, n),
  castle: (d, n) => void d.more('castle', n),
  income: (d, n) => void d.more('income', n),
  tower: (d, n) => void d.more('tower', n),
  guard: (d, n) => void d.more('guard', n),
  raze: (d, n) => void d.more('raze', n),
};
