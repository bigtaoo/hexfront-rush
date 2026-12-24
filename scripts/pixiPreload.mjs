// Pixi imports its WebGL renderer and its browser extensions only once Application.init runs,
// after the game's code has come in and run: one more round trip (over half a second on a slow
// phone line) before the first frame. Every build's page names them with the game's own chunk
// (codeMeta.mjs, D184) and the start fetches them together, its loading bar counting their bytes.
import { BUDGET } from './bundleBudget.mjs';

/** The dynamic chunks Pixi loads on its way to the first frame on a WebGL page. */
const PIXI_START = ['WebGLRenderer', 'browserAll', 'webworkerAll'];

/** The chunks a page should ask for at once: `starts` and what they import, by file. */
export function startChunks(bundle, starts = PIXI_START) {
  const byName = new Map();
  for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.isDynamicEntry) byName.set(c.name, c);
  const out = new Set();
  const add = (file) => {
    if (out.has(file)) return;
    out.add(file);
    for (const dep of bundle[file]?.imports ?? []) add(dep);
  };
  for (const name of starts) {
    const c = byName.get(name);
    if (c) add(c.fileName);
  }
  // the entry and what it imports statically are fetched by the page already
  for (const c of Object.values(bundle)) {
    if (c.type === 'chunk' && c.isEntry) {
      out.delete(c.fileName);
      for (const dep of c.imports) out.delete(dep);
    }
  }
  return [...out].sort();
}

/** Vite's 500 kB chunk warning, moved to the boot chunk's limit (scripts/bundleBudget.mjs): Pixi's
 *  core and the game, ~1,100 kB before gzip on 0.12.4, are what the first frame runs. The warning only
 *  prints; what fails a chunk that outgrows its limit is `npm run check:bundle` (D684). */
export const CHUNK_WARN_KB = Math.ceil(BUDGET.find((b) => b.name === 'boot').max / 1000);
