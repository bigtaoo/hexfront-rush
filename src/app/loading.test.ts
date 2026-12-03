import { describe, expect, it } from 'vitest';
import { barClip, Loading, STAGES } from './loading';

const told = () => {
  const got: number[] = [];
  return { got, platform: { loadingProgress: (p: number) => void got.push(Math.round(p)) } };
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
    l.cover(0.3);
    l.set(0.9);
    expect(got).toEqual([8, 18, 55, 92, 100]);
  });

  it('starts the stages in order and ends them at the full bar', () => {
    const v = [STAGES.bridge, STAGES.code, STAGES.art, STAGES.menu];
    expect([...v].sort((a, b) => a - b)).toEqual(v);
    expect(STAGES.menu).toBe(1);
  });

  it('fills by a clip from the right that keeps the end round, never past either end', () => {
    expect(barClip(0.06)).toBe('inset(0 94.0% 0 0 round 6px)');
    expect(barClip(1)).toBe('inset(0 0.0% 0 0 round 6px)');
    expect(barClip(-1)).toBe('inset(0 100.0% 0 0 round 6px)');
    expect(barClip(2)).toBe('inset(0 0.0% 0 0 round 6px)');
  });
});
