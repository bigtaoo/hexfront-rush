// The frame loop over a board that stands still (the new home): the picture is not drawn again, the
// frame's listeners go on slowly. And with nothing said about stillness, the loop is what it always
// was: one render a frame, after the listeners. Run on Pixi's own ticker, since taking its render
// listener off depends on how Pixi put it on.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ticker, UPDATE_PRIORITY, type Application } from 'pixi.js';
import { QualityRuntime } from './qualityRuntime';
import { LEVELS } from './quality';

let next: ((now: number) => void) | null = null;
let now = 1000;
const log: string[] = [];

/** `ms` of a 60 Hz screen. */
const run = (ms: number): void => {
  for (const end = now + ms; now < end; ) {
    now += 1000 / 60;
    const f = next!;
    next = null;
    f(now);
  }
};
const count = (what: string): number => log.filter((x) => x === what).length;

function start(still?: () => boolean): void {
  const app = {
    ticker: new Ticker(),
    screen: { width: 360, height: 640 },
    renderer: { resolution: 1, resize: () => {} },
    render: () => void log.push('render'),
  } as unknown as Application;
  // as Pixi's TickerPlugin puts it there
  app.ticker.add(app.render, app, UPDATE_PRIORITY.LOW);
  const no = (): boolean => false;
  new QualityRuntime(app, { start: 0, min: 0, max: LEVELS.length - 1 } as ConstructorParameters<typeof QualityRuntime>[1], no, no, 1, no, still);
  app.ticker.add(() => void log.push('frame'));
}

beforeEach(() => {
  log.length = 0;
  vi.stubGlobal('requestAnimationFrame', (f: (now: number) => void) => ((next = f), 1));
});
afterEach(() => vi.unstubAllGlobals());

describe('the frame loop', () => {
  it('renders once a frame, after the frame’s listeners', () => {
    start();
    run(500);
    expect(count('frame')).toBeGreaterThan(10);
    expect(count('render')).toBe(count('frame'));
    expect(log.slice(0, 4)).toEqual(['frame', 'render', 'frame', 'render']);
  });

  it('draws nothing over a still board, and calls the listeners about ten times a second', () => {
    start(() => true);
    run(2000);
    expect(count('render')).toBe(0);
    expect(count('frame')).toBeGreaterThanOrEqual(16);
    expect(count('frame')).toBeLessThanOrEqual(24);
  });

  it('draws again with the first frame after the board moves', () => {
    let still = true;
    start(() => still);
    run(500);
    still = false;
    run(40);
    expect(count('render')).toBeGreaterThan(0);
  });
});
