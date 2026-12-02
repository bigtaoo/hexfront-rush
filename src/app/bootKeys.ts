// The storage keys the Playgama start reads in its one storage.get (platform/playgama/bridgeStore.ts),
// before the game's code is fetched: so they are written out here rather than imported from save.ts,
// which would pull the save's whole module graph into the first chunk. bootKeys.test.ts holds them to
// save.ts's SAVE_KEY.

export const BOOT_KEYS: readonly string[] = ['hexfront_save'];
