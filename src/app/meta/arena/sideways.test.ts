// On a phone held sideways the arena's standing rule is read without scrolling: the shield stands
// beside the rank's name and not over it (arena.css).

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const CSS = readFileSync('src/app/meta/arena/arena.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

it('puts the shield beside the name where the rule would be under the fold', () => {
  const from = CSS.indexOf('@media (max-height: 560px) and (min-aspect-ratio: 5/4)');
  expect(from).toBeGreaterThan(-1);
  const block = CSS.slice(from, CSS.indexOf('\n}', from));
  expect(block).toMatch(/\.m-sec:has\(> \.m-arena-rule\) > \.m-hero \{ flex-direction: row; \}/);
  expect(block).toMatch(/\.m-sec:has\(> \.m-arena-rule\) > \.m-hero > \.m-stand \{ width: auto;/);
});
