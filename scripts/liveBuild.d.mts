// Types for liveBuild.mjs, for the tests.

export function codeNames(html: string): string[];
export function idIn(code: string): string;
export function pageProblem(id: string, read: (path: string) => string | Promise<string>): Promise<string>;
