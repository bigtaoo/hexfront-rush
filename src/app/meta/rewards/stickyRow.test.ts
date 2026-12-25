// The results' "play again" and "menu" are at hand on a card taller than the screen: the row keeps to
// the bottom of what shows and the rest scrolls behind it (rewards.css).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync('src/app/meta/rewards/rewards.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!] as const);
const body = (sel: string) => rules.filter(([s]) => s === sel).map(([, b]) => b).join(';');

describe('the buttons of the results', () => {
  it('keep to the bottom of the card while it scrolls', () => {
    const row = body('.m-rewards-on .card.res .row');
    expect(row).toMatch(/position: sticky/);
    expect(row).toMatch(/bottom: calc\(-1 \* var\(--pad\)\)/);
  });

  it('stand on paper of their own: what scrolls behind them is not read through them', () => {
    expect(body('.m-rewards-on .card.res .row')).toMatch(/background: .*var\(--paper-lo\)/);
  });

  it('are held by the whole card upright, not only by its second half', () => {
    expect(CSS).toMatch(/@media not all and \(max-height: 560px\) and \(min-aspect-ratio: 5\/4\) \{\s*\.m-rewards-on \.resR \{ display: contents; \}/);
  });
});

describe('what the match paid, and the ad for a better retry', () => {
  it('are seen over the buttons on a low upright screen: the table goes below them (D713)', () => {
    expect(body('.m-rewards-on .resR > .stats')).toMatch(/order: 1/);
  });
});
