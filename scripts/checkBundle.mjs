// Fails if a heavy file of the web build is over its limit (scripts/bundleBudget.mjs, D684).
//
//   npm run check:bundle          builds into dist/ first, then weighs it; part of `npm run check`
//   node scripts/checkBundle.mjs  weighs the dist/ that is there, whatever it was built from
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { weigh } from './bundleBudget.mjs';

const ASSETS = fileURLToPath(new URL('../dist/assets', import.meta.url));

let names;
try {
  names = readdirSync(ASSETS);
} catch {
  console.error('Bundle size: no dist/assets to weigh; run `npm run build` first, or `npm run check:bundle`, which does both');
  process.exit(1);
}
const { lines, errors } = weigh(names.map((n) => [n, statSync(join(ASSETS, n)).size]));
if (errors.length) {
  console.error(`Bundle size (limits in scripts/bundleBudget.mjs):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`bundle size ok:\n  ${lines.join('\n  ')}`);
