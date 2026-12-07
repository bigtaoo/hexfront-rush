// Types for codeMeta.mjs, for the tests.

export const CODE_STARTS: string[];
export function codeFiles(bundle: Record<string, unknown>): { name: string; bytes: number }[];
export function codeMetaTag(files: { name: string; bytes: number }[]): string;
export function codeMeta(): unknown;
