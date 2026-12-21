import { describe, expect, it } from 'vitest';
import { Loading, STAGES, type LoadScreen } from './loading';

const told = () => {
  const got: number[] = [];
  return { got, platform: { loadingProgress: (p: number) => void got.push(Math.round(p)) } };
};

/** A screen that writes down what it was told. */
const screen = (): LoadScreen & { log: string[] } => {
  const log: string[] = [];
  return {
    log,
    set: (v) => void log.push(v.toFixed(2)),
    fail: () => void log.push('fail'),
    done: () => void log.push('done'),
    show: () => void log.push('show'),
    hide: () => void log.push('hide'),
  };
};

describe('the loading bar', () => {
  it('tells the platform each step, never backwards, and stops once the game is up', () => {
    const { got, platform } = told();
    const l = new Loading(platform, null);
    l.set(STAGES.bridge);
    l.set(STAGES.code);
    l.set(0.05);
    const art = l.stretch(STAGES.art);
    art(0);
    art(0.5);
    art(1);
    art(2);
    l.done();
    l.cover();
    l.waitAt(0.9);
    expect(got).toEqual([5, 62, 80, 97, 100]);
  });

  it('moves the page’s screen with it, then hands it over and borrows it back for a wait', () => {
    const s = screen();
    const l = new Loading(undefined, s);
    l.set(0.3);
    l.set(0.2);
    l.done();
    l.cover();
    l.waitAt(0.5);
    l.uncover();
    expect(s.log).toEqual(['0.30', '1.00', 'done', '0.00', 'show', '0.50', 'hide']);
  });

  it('carries the start’s bar on into a wait that takes the screen over from it, and only that one', () => {
    const s = screen();
    const l = new Loading(undefined, s);
    l.set(STAGES.firstArt);
    l.done(() => {
      l.cover();
      l.waitAt(0);
      l.waitAt(0.5);
    });
    l.waitAt(1);
    l.uncover();
    expect(s.log).toEqual(['0.80', '1.00', 'done', '0.80', 'show', '0.90', '1.00', 'hide']);
    // a later wait has a bar of its own
    s.log.length = 0;
    l.cover();
    l.waitAt(0.5);
    expect(s.log).toEqual(['0.00', 'show', '0.50']);
  });

  it('starts the stages in order and ends them at the full bar', () => {
    const v = [STAGES.bridge, STAGES.code, STAGES.firstArt, STAGES.art, STAGES.menu];
    expect([...v].sort((a, b) => a - b)).toEqual(v);
    expect(STAGES.menu).toBe(1);
  });

  it('says whether the screen is over the game: until done, and again through a later wait (D347)', () => {
    const l = new Loading(undefined, null);
    expect(l.covering).toBe(true);
    l.done(() => l.cover());
    expect(l.covering).toBe(true);
    l.uncover();
    expect(l.covering).toBe(false);
    l.cover();
    expect(l.covering).toBe(true);
  });
});
