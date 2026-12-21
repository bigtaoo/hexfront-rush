// The game's version as telemetry and the platform's error reports name it. On its own so the
// Playgama start's small chunk (main.playgama.ts) can say it before the game's code is in.

/** The package version without its commit ('0.5.2'): the build id is one value per commit. */
export const GAME_VERSION = (typeof __HF_BUILD__ === 'string' ? __HF_BUILD__ : 'test').split('+')[0]!;
