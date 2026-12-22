// Every system of the five phases, made once and asked in one fixed order (SYSTEM_IDS). The list is
// whole from the start, with empty systems in the places not written yet, so no session ever has
// to touch it. What a system that is not open says is never asked for.

import type { Save } from '../../save';
import type { PanelId } from '../ui/panelList';
import { ArenaSystem } from '../arena/arena';
import { AscendSystem } from '../ascend/ascend';
import { CitySystem } from '../city/city';
import { CommanderSystem } from '../commander/commander';
import { EliteSystem } from '../elite/elite';
import { ExpedSystem } from '../exped/exped';
import { GearSystem } from '../gear/gear';
import { HomeSystem } from '../home/home';
import { IdleSystem } from '../idle/idle';
import { MountsSystem } from '../mounts/mounts';
import { PassSystem } from '../pass/pass';
import { RecruitSystem } from '../recruit/recruit';
import { RelicsSystem } from '../relics/relics';
import { RewardsSystem } from '../rewards/rewards';
import { ShopSystem } from '../shop/shop';
import { SkinsSystem } from '../skins/skins';
import { TalentSystem } from '../talent/talent';
import { TasksSystem } from '../tasks/tasks';
import { UnitsSystem } from '../units/units';
import type { LoadoutDraft } from './loadoutDraft';
import type { Moment } from './metaClock';
import type { MetaHub } from './metaHub';
import type { MetaMode } from './metaMode';
import type { MetaSystem } from './metaSystem';
import { freshPerks, type Perks } from './perks';
import type { Reward } from './reward';
import { SYSTEM_IDS, type SystemId } from './systems';

const MAKE = {
  units: (h: MetaHub) => new UnitsSystem(h),
  city: (h: MetaHub) => new CitySystem(h),
  recruit: (h: MetaHub) => new RecruitSystem(h),
  idle: (h: MetaHub) => new IdleSystem(h),
  rewards: (h: MetaHub) => new RewardsSystem(h),
  commander: (h: MetaHub) => new CommanderSystem(h),
  home: (h: MetaHub) => new HomeSystem(h),
  arena: (h: MetaHub) => new ArenaSystem(h),
  exped: (h: MetaHub) => new ExpedSystem(h),
  tasks: (h: MetaHub) => new TasksSystem(h),
  shop: (h: MetaHub) => new ShopSystem(h),
  pass: (h: MetaHub) => new PassSystem(h),
  relics: (h: MetaHub) => new RelicsSystem(h),
  talent: (h: MetaHub) => new TalentSystem(h),
  ascend: (h: MetaHub) => new AscendSystem(h),
  elite: (h: MetaHub) => new EliteSystem(h),
  gear: (h: MetaHub) => new GearSystem(h),
  mounts: (h: MetaHub) => new MountsSystem(h),
  skins: (h: MetaHub) => new SkinsSystem(h),
} satisfies Record<SystemId, (h: MetaHub) => MetaSystem>;

/** Whose panel comes up first on the home page: what the player is owed before what is for sale. */
const GREET_ORDER: readonly SystemId[] = ['commander', 'arena', 'pass', 'tasks', 'shop'];

export type Systems = { [K in SystemId]: ReturnType<(typeof MAKE)[K]> };
/** Stand-ins for some of the systems (the tests' fakes). */
export type SystemMakers = Partial<Record<SystemId, (h: MetaHub) => MetaSystem>>;

export class MetaRegistry {
  private readonly all: Record<SystemId, MetaSystem>;

  constructor(private readonly hub: MetaHub, makers: SystemMakers = {}) {
    const make: Record<SystemId, (h: MetaHub) => MetaSystem> = { ...MAKE, ...makers };
    this.all = Object.fromEntries(SYSTEM_IDS.map((id) => [id, make[id](hub)])) as Record<SystemId, MetaSystem>;
  }

  /** One system, by its own class: `registry.get('units').upgrade(3)`. */
  get<K extends SystemId>(id: K): Systems[K] {
    return this.all[id] as Systems[K];
  }

  /** Lets every system this build has subscribe to the bus (metaHub.ts, once a page). */
  start(): void {
    for (const id of SYSTEM_IDS) if (this.hub.gate.built(id)) this.all[id].start?.();
  }

  /** Adds what every open system has to say about a match in `mode` to the draft. */
  contribute(save: Save, draft: LoadoutDraft, mode: MetaMode): void {
    for (const s of this.open(save)) s.contribute?.(save, draft, mode);
  }

  /** What the open systems make better outside the matches. */
  perks(save: Save): Perks {
    const p = freshPerks();
    for (const s of this.open(save)) s.perks?.(save, p);
    return p;
  }

  /** The red dots of one system: how many things wait there; 0 while it is not open. */
  dots(id: SystemId, save: Save, now: Moment): number {
    return this.hub.gate.open(id, save) ? (this.all[id].dots?.(save, now) ?? 0) : 0;
  }

  /** The one panel to open now that the home page is up; null: none. */
  greets(save: Save, now: Moment): PanelId | null {
    for (const id of GREET_ORDER) {
      const panel = this.hub.gate.open(id, save) ? this.all[id].greets?.(save, now) : null;
      if (panel) return panel;
    }
    return null;
  }

  /** What a reward comes as, once every open system has had its say (wallet.ts). */
  arrives(save: Save, r: Reward): Reward {
    return this.open(save).reduce((x, s) => s.arrives?.(save, x) ?? x, r);
  }

  private open(save: Save): MetaSystem[] {
    return this.hub.gate.opened(save).map((id) => this.all[id]);
  }
}
