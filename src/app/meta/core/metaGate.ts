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
const chapter1 = past(STAGES_PER_CHAPTER - 1);
/** The stage whose win opens the city, the mine cart and the shop: 1-3. */
export const CITY_STAGE = 2;
const stage13 = past(CITY_STAGE);

const UNLOCK: Readonly<Record<SystemId, (s: Save) => boolean>> = {
  // from the first screen on: the tutorial's own reward has to land somewhere
  rewards: () => true, commander: () => true, home: () => true,
  units: trained, recruit: trained,
  city: stage13, idle: stage13,
  arena: chapter1, tasks: commander(5), exped: commander(8),
  shop: stage13, pass: commander(5),
  relics: commander(10), talent: commander(10), ascend: commander(12), elite: past(2 * STAGES_PER_CHAPTER - 1),
  gear: commander(15), mounts: commander(18), skins: commander(10),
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

  /** Every system open to this player, in SYSTEM_IDS order. */
  opened(save: Save = this.save()): SystemId[] {
    return SYSTEM_IDS.filter((id) => this.open(id, save));
  }
}
