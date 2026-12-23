// The stored save's `meta` part, moved up to the present version (metaSave.ts META_V).
//
// Up to metaV 2 there was no meta game, so there is nothing to convert: such a save gets a fresh
// state, and a stray `meta` field in it was not written by the game and is not read. What an old
// player is due for the stars and wins they already have is not worked out here either: the
// commander system gives it, once, when the meta game first opens for this save (`welcomed`).
// That way it also reaches a player whose save turned 3 while META_LEVEL was still 0.

import { META_STATE, type MetaState } from './metaState';

export const migrateMeta = (stored: unknown, from: number): MetaState => (from < 3 ? META_STATE.fresh() : META_STATE.clean(stored));
