// The ways to play as the meta game tells them apart (META-PLAN.md section 3's table), and which
// of them the player's build goes into. The tutorial, the daily challenge and online play the
// standard setup whatever the save holds: everyone meets the same match there.

import type { MatchKind } from '../../campaignUi';

export type MetaMode = MatchKind['kind'] | 'tutorial' | 'online';

/** The modes the loadout goes into. */
const BUILT: ReadonlySet<MetaMode> = new Set<MetaMode>(['stage', 'quick', 'arena', 'exped', 'elite']);

export const usesLoadout = (mode: MetaMode): boolean => BUILT.has(mode);
