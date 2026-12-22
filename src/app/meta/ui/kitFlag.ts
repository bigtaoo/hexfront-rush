// ?kit=1 shows the kit instead of the game (showcase/Showcase.ts), on the developer's own machine only.

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The showcase is asked for, and this is the place for it. */
export const wantsKit = (at: Pick<Location, 'hostname' | 'search'>): boolean => LOCAL.has(at.hostname) && new URLSearchParams(at.search).get('kit') === '1';
