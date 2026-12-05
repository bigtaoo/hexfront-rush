// Types for atlasPreload.mjs, for the tests.

export const SAVE_KEY: string;
export const SAVER: number;
export const HALF_GB: number;
export const MAX_RES: number;
export const SMALL_LONG: number;
export const NO_FONT: string[];
export const FONT: string;
export const HALF_RULE: string;
export const FONT_RULE: string;
export function headScript(full: string[], half: string[]): string;
export function firstPages(dir: string): number[];
export function assetFile(bundle: Record<string, unknown>, name: string): string | null;
export function preloadAtlas(assetsDir?: string): unknown;
