import { describe, expect, it } from 'vitest';
import { bannerSvg } from './bannerArt';
import { MASTERY_UNLOCKS, PAINTS, TITLE_COUNT, masteryProgress, newMasteryRewards, nextMasteryReward, paintOpen, shownPaint, shownTitle, titleOpen } from './masteryRewards';

describe('mastery rewards (D302)', () => {
  it('has each title and colour once, in rising order, the last at every tier', () => {
    const ats = MASTERY_UNLOCKS.map((u) => u.at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
    expect(MASTERY_UNLOCKS.filter((u) => u.kind === 'title').map((u) => u.key)).toEqual([...Array(TITLE_COUNT).keys()]);
    expect(MASTERY_UNLOCKS.filter((u) => u.kind === 'paint').map((u) => u.key)).toEqual([...Array(PAINTS.length).keys()].slice(1));
    expect(ats.at(-1)).toBe(60);
  });

  it('a first match opens nothing; the colours of 0 are the banner\'s own and always open', () => {
    expect(newMasteryRewards(0, 5)).toEqual([]);
    expect(paintOpen(0, 0)).toBe(true);
    expect(titleOpen(0, 7)).toBe(false);
    expect(newMasteryRewards(7, 17)).toEqual([{ kind: 'title', key: 0, at: 8 }, { kind: 'paint', key: 1, at: 16 }]);
  });

  it('shows the chosen title if open, else the highest open one, else none', () => {
    expect(shownTitle(-1, 0)).toBe(-1);
    expect(shownTitle(-1, 31)).toBe(2);
    expect(shownTitle(0, 31)).toBe(0);
    // a title chosen that is not open (a save edited by hand): the highest open instead
    expect(shownTitle(5, 31)).toBe(2);
    expect(shownPaint(3, 34)).toBe(0);
    expect(shownPaint(3, 35)).toBe(3);
  });

  it('measures the bar from the last reward to the next', () => {
    expect(nextMasteryReward(0)).toEqual({ kind: 'title', key: 0, at: 8 });
    expect(masteryProgress(4)).toEqual({ from: 0, to: 8, left: 4, frac: 0.5 });
    expect(masteryProgress(18)).toEqual({ from: 16, to: 20, left: 2, frac: 0.5 });
    expect(nextMasteryReward(60)).toBeNull();
    expect(masteryProgress(60)).toEqual({ from: 60, to: 60, left: 0, frac: 1 });
  });

  it('paints a banner in the colours picked, keeping its own for 0', () => {
    expect(bannerSvg(2, '', 0)).toBe(bannerSvg(2));
    const p = PAINTS[4]!;
    const svg = bannerSvg(2, '', 4);
    expect(svg).toContain(p.cloth);
    expect(svg).toContain(p.trim);
  });
});
