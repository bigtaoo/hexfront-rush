// "Tap to continue" over a match a host's pause holds, and the press that ends it (D347).
import { describe, expect, it } from 'vitest';
import { HINT_AFTER_MS, PauseHint } from './pauseHint';

function hint() {
  const log: string[] = [];
  const s = { state: 'match', held: -1, user: false, press: () => {} };
  const g = {
    get state() { return s.state; },
    pause: { get userPause() { return s.user; }, heldMs: () => s.held, wake: () => void ((s.held = -1), log.push('wake')) },
  };
  const el = {
    classList: { toggle: (_: string, hide?: boolean) => void log.push(hide ? 'hide' : 'show') },
    addEventListener: (_: 'pointerdown', fn: () => void) => void (s.press = fn),
  };
  const h = new PauseHint(g as unknown as ConstructorParameters<typeof PauseHint>[0], el, (n, d) => void log.push(`${n} ${String(d['held_ms'])}`));
  return { h, log, s };
}

describe('the words over a held match', () => {
  it('come up once the pause has held long enough, and a press ends the pause and takes them away', () => {
    const { h, log, s } = hint();
    s.held = HINT_AFTER_MS - 1;
    h.frame();
    expect(log).toEqual([]);
    s.held = HINT_AFTER_MS;
    h.frame();
    h.frame();
    expect(log).toEqual(['show', `pause_hint ${HINT_AFTER_MS}`]);
    s.press();
    expect(log.slice(2)).toEqual(['wake', 'hide']);
  });

  it('stay away outside a match and under the player’s own pause menu', () => {
    const { h, log, s } = hint();
    s.held = 9000;
    s.state = 'menu';
    h.frame();
    s.state = 'match';
    s.user = true;
    h.frame();
    expect(log).toEqual([]);
  });
});
