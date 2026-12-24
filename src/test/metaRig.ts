// A meta game without a game around it, for the tests of the core and of every system: a real hub
// over a save of its own, a clock the test holds, no real page and no real shop. What was sent,
// said and saved is written down.

import type { TrackData } from '../platform/types';
import type { Payments } from '../platform/payments';
import type { MetaEventName, MetaEvents } from '../app/meta/core/metaBus';
import { META_LEVEL_MAX } from '../app/meta/core/metaGate';
import { MetaHub } from '../app/meta/core/metaHub';
import type { SystemMakers } from '../app/meta/core/metaRegistry';
import { xpAt } from '../app/meta/core/economy/commander';
import { STAGE_COUNT } from '../app/campaign';
import { freshSave, type Save } from '../app/save';

export const DAY = 86400000;
/** A Wednesday, noon UTC, in the middle of a month. */
export const NOON = Date.UTC(2026, 10, 18, 12);

/** A player far enough on for every system to be open to them, with nothing else in the save: what
 *  the stages pay once is noted as paid, so the commander's welcome has nothing to add. */
export function grownSave(): Save {
  const s = freshSave();
  s.tutorialDone = true;
  s.stages = new Array<number>(STAGE_COUNT).fill(1);
  s.meta.xp = xpAt(20);
  s.meta.salt = 7;
  s.meta.welcomed = true;
  s.meta.paid.normal = [...s.stages];
  return s;
}

export interface RigOptions {
  /** The phases that are on (META_LEVEL); all five when left out. */
  level?: number;
  save?: Save;
  at?: number;
  makers?: SystemMakers;
  payments?: Payments;
  settled?: () => boolean;
  waiting?: () => boolean;
  claim?: () => Promise<boolean>;
}

export function metaRig(o: RigOptions = {}) {
  const sent: [string, TrackData][] = [];
  const rig = {
    save: o.save ?? grownSave(),
    /** The device's clock. */
    at: o.at ?? NOON,
    /** The save as last written, and how often it was. */
    disk: '', writes: 0,
    sent,
    /** Everything said on the bus under `name` from now on. */
    hear<K extends MetaEventName>(name: K): MetaEvents[K][] {
      const heard: MetaEvents[K][] = [];
      hub.bus.on(name, (e) => void heard.push(e));
      return heard;
    },
  };
  const hub = new MetaHub({
    save: () => rig.save,
    persist: () => {
      rig.disk = JSON.stringify(rig.save);
      rig.writes++;
    },
    track: (name, data) => void sent.push([name, data]),
    level: o.level ?? META_LEVEL_MAX,
    payments: o.payments ?? null,
    settled: o.settled,
    waiting: o.waiting,
    claim: o.claim,
    source: () => rig.at,
    makers: o.makers,
  });
  return Object.assign(rig, { hub });
}
