// The meta systems' names (META-DEV-PLAN.md): the one list the registry, the gate, the panels, the
// red dots and the telemetry all key on. Fixed before the first system was written, so no later
// session has to touch a shared list to add its own.

export const SYSTEM_IDS = [
  'units', 'city', 'recruit', 'idle', 'rewards', 'commander', 'home',
  'arena', 'exped', 'tasks',
  'shop', 'pass',
  'relics', 'talent', 'ascend', 'elite',
  'gear', 'mounts', 'skins',
] as const;
export type SystemId = (typeof SYSTEM_IDS)[number];

/** The META_LEVEL (the release, 1 = 0.8.0 to 5 = 0.12.0) a system first shows at. */
export const SYSTEM_LEVEL: Readonly<Record<SystemId, 1 | 2 | 3 | 4 | 5>> = {
  units: 1, city: 1, recruit: 1, idle: 1, rewards: 1, commander: 1, home: 1,
  arena: 2, exped: 2, tasks: 2,
  shop: 3, pass: 3,
  relics: 4, talent: 4, ascend: 4, elite: 4,
  gear: 5, mounts: 5, skins: 5,
};
