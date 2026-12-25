// What of the meta game is there at all: the build's META_LEVEL and, under it, each system's own
// moment in a player's first days (META-PLAN.md section 8, "one by one"). The one place that
// decides it: panels, dots, the loadout and the rewards all ask here, so a system that is not
// open shows nothing, gives nothing and adds nothing to a match.

import { STAGES_PER_CHAPTER } from '../../campaign';
import type { Save } from '../../save';
import { commanderLevel } from './economy/commander';
import { SYSTEM_IDS, SYSTEM_LEVEL, type SystemId } from './systems';

/** The release's phase: 0 none of it (the game as it was), 1 to 5 the phases up to that one. */
export const META_LEVEL: number = 5;
export const META_LEVEL_MAX = 5;

const trained = (s: Save): boolean => s.tutorialDone;
/** Won the campaign's stage with this index (0: 1-1). */
const past = (stage: number) => (s: Save): boolean => (s.stages[stage] ?? 0) > 0;
const commander = (lv: number) => (s: Save): boolean => commanderLevel(s.meta.xp) >= lv;
/** The commander level a save was at when a build with the levels below first looked at it: a count
 *  in `seen`, no moment (seenTimes.ts has none of it). */
const FROM = 'gate.from';
/** Opens at `now`, and at `was` for a save that had got that far before the level was raised (D690).
 *  One not looked at yet counts as one that had: nothing is shut that was open. */
const raised = (was: number, now: number) => (s: Save): boolean => {
  const lv = commanderLevel(s.meta.xp);
  return lv >= now || Math.min(lv, s.meta.seen[FROM] ?? lv) >= was;
};
const chapter1 = past(STAGES_PER_CHAPTER - 1);
/** The stage whose win opens the city, the mine cart and the shop: 1-3. */
export const CITY_STAGE = 2;
const stage13 = past(CITY_STAGE);

const UNLOCK: Readonly<Record<SystemId, (s: Save) => boolean>> = {
  // from the first screen on: the tutorial's own reward has to land somewhere
  rewards: () => true, commander: () => true, home: () => true,
  units: trained, recruit: trained,
  city: stage13, idle: stage13,
  arena: chapter1, elite: past(2 * STAGES_PER_CHAPTER - 1), shop: stage13,
  // one at a time, and none long after the last (D690)
  tasks: raised(5, 6), pass: raised(5, 7), exped: commander(8), relics: commander(9), talent: commander(10),
  skins: raised(10, 11), ascend: commander(12), gear: commander(13), mounts: commander(16),
};

export class MetaGate {
  /** `level` is META_LEVEL, or what a local page asked for (dev.ts ?meta=N). */
  constructor(private readonly save: () => Save, public level: number = META_LEVEL) {}

  /** Some of it is there: false, and nothing of the meta game may show, give or count. */
  get on(): boolean {
    return this.level > 0;
  }

  /** This build has the system, for whoever has got that far (a locked entrance may show then). */
  built(id: SystemId): boolean {
    return this.level >= SYSTEM_LEVEL[id];
  }

  /** The system is there for this player. */
  open(id: SystemId, save: Save = this.save()): boolean {
    return this.built(id) && UNLOCK[id](save);
  }

  /** Notes how far `save` was, once, at the page's first look at it (MetaHub.reopen): the later levels
   *  are for whoever had not reached the earlier ones by then. A build without the skins, the last of
   *  them, notes nothing. */
  keep(save: Save = this.save()): void {
    if (this.built('skins')) save.meta.seen[FROM] ??= commanderLevel(save.meta.xp);
  }

  /** Every system open to this player, in SYSTEM_IDS order. */
  opened(save: Save = this.save()): SystemId[] {
    return SYSTEM_IDS.filter((id) => this.open(id, save));
  }
}
