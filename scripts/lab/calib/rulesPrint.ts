// The fingerprint of the engine's own code. The engine version tells one release from another; while
// the traits and the banner are being tuned their rules change many times within one version, and rows
// kept from before a change must never be counted with rows from after it (docs/meta/engine-2.md 7.3).

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../../../src/sim/', import.meta.url);

/** Any edit under src/sim changes it, even a comment's: a match too many is cheaper than a wrong count. */
export const RULES = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort()
  .reduce((h, f) => h.update(f + '\n' + readFileSync(new URL(f, dir), 'utf8').replace(/\r/g, '')), createHash('sha1')).digest('hex').slice(0, 6);
