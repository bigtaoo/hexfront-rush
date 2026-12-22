// The meta systems' string tables put together: one per language, made of every system's own file.

export type MetaTable = Record<string, string>;
/** What `import.meta.glob` hands a language pack: a path, and the module at it. */
export type TableFiles = Record<string, { default: MetaTable }>;

/** The system a table's path belongs to: '../../units/lang/de.ts' is 'units'. */
export const tableOwner = (path: string): string => /([^/]+)\/lang\/[a-z]+\.ts$/.exec(path)?.[1] ?? '';

/** Every system's table in one. Two systems cannot take each other's keys: each file's all begin
 *  with its own directory's name, and metaLang.test.ts holds them to it. */
export function merge(files: TableFiles): MetaTable {
  const all: MetaTable = {};
  for (const path of Object.keys(files).sort()) Object.assign(all, files[path]!.default);
  return all;
}
