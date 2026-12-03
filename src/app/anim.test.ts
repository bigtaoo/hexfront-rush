import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { easeOutCubic, smoothstep } from '../view/ease';
import { enterFrames, exitFrames, popFrames, riseFrames, sampled } from './anim';
import { scrollsUnder } from './dom';
import { usableButton } from './panelKeys';
import { HOLD_MS, NEW_STAR, POP_MS, REVEAL, revealEnd } from './result';

// The DOM's animations (anim.ts) are view/ease.ts's curves sampled into keyframes. What has to stay
// true: the samples are the curves, reduced motion keeps only the fades, the results are all in
// sight within half a second while their buttons wait out the hold, and the loading bar's slide
// in index.html is the same smoothstep, moved by transform.

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const html = (): string => readFileSync(`${ROOT}index.html`, 'utf8');

describe('a curve sampled into keyframes', () => {
  it('lands on the curve at every even offset, first and last included', () => {
    const f = sampled(easeOutCubic, (e) => ({ v: e }), 8);
    expect(f).toHaveLength(9);
    f.forEach((k, i) => {
      expect(k.offset).toBeCloseTo(i / 8);
      expect(k.v).toBeCloseTo(easeOutCubic(i / 8));
    });
  });

  it('brings a panel in from clear to solid, rising into place', () => {
    const f = enterFrames(false);
    expect(f[0]).toMatchObject({ opacity: 0, transform: 'translateY(12px)' });
    expect(f.at(-1)).toMatchObject({ opacity: 1, transform: 'translateY(0px)' });
    expect(riseFrames().at(-1)!.transform).toBe('translateY(0px)');
  });

  it('keeps only the fades under reduced motion', () => {
    for (const f of [enterFrames(true), popFrames(true), exitFrames()]) for (const k of f) expect(k.transform).toBeUndefined();
    expect(exitFrames()[0]!.opacity).toBe(1);
    expect(exitFrames().at(-1)!.opacity).toBe(0);
  });

  it('pops a result piece past full size and settles it at full size', () => {
    const f = popFrames(false);
    const scales = f.map((k) => Number(/scale\(([\d.]+)\)/.exec(String(k.transform))![1]));
    expect(scales[0]).toBeCloseTo(0.4);
    expect(Math.max(...scales)).toBeGreaterThan(1.05);
    expect(scales.at(-1)).toBe(1);
    expect(f.at(-1)!.opacity).toBe(1);
  });
});

describe('the results’ reveal', () => {
  it('has every piece on its way within 0.4 s, so the card is never half empty for long', () => {
    for (const [, at] of REVEAL) expect(at).toBeLessThanOrEqual(400);
    // a piece is solid a third of the way through its pop: the last one by about half a second
    expect(Math.max(...REVEAL.map(([, at]) => at)) + POP_MS / 3).toBeLessThanOrEqual(500);
  });

  it('keeps the buttons off until the last piece is in, and never less than the hold', () => {
    const end = revealEnd(false);
    expect(end).toBeGreaterThanOrEqual(HOLD_MS);
    expect(end).toBeGreaterThanOrEqual(NEW_STAR[0] + NEW_STAR[1]);
    for (const [, at] of REVEAL) expect(end).toBeGreaterThanOrEqual(at + POP_MS);
    expect(revealEnd(true)).toBe(HOLD_MS);
    expect(HOLD_MS).toBeGreaterThanOrEqual(600);
  });
});

describe('a button the keys may press', () => {
  afterEach(() => vi.unstubAllGlobals());
  const button = (inside: string | null) => ({ offsetParent: {}, disabled: false, closest: (sel: string) => (inside && sel.includes(inside) ? {} : null) });

  it('is not one on a results card still coming in, nor on a panel going', () => {
    for (const [inside, ok] of [[null, true], ['[data-revealing]', false], ['.leaving', false]] as const) {
      vi.stubGlobal('document', { getElementById: () => button(inside) });
      expect(usableButton('againBtn'), String(inside)).toBe(ok);
    }
  });
});

describe('a touch that may scroll', () => {
  it('is one that began inside a box marked .scroll, and only that', () => {
    expect(scrollsUnder({ closest: (s: string) => (s === '.scroll' ? {} : null) } as unknown as EventTarget)).toBe(true);
    expect(scrollsUnder({ closest: () => null } as unknown as EventTarget)).toBe(false);
    expect(scrollsUnder(null)).toBe(false);
  });

  it('is allowed on every card and on every list that scrolls inside one', () => {
    const page = html();
    const css = page.slice(0, page.indexOf('</style>'));
    expect(/body \.scroll, body \.scroll \* \{ touch-action: pan-y; \}/.test(css)).toBe(true);
    expect(/\.scroll \{ overscroll-behavior: contain; \}/.test(css)).toBe(true);
    const body = page.slice(page.indexOf('</style>'));
    for (const tag of body.matchAll(/<[^>]*class="([^"]*)"[^>]*>/g)) {
      const cls = tag[1]!.split(/\s+/);
      if (['card', 'howScroll', 'briefScroll', 'achGrid'].some((c) => cls.includes(c))) expect(cls, tag[0]).toContain('scroll');
    }
    expect(/<ol id="boardList" class="scroll">/.test(body)).toBe(true);
  });
});

describe('the loading bar’s slide', () => {
  it('is smoothstep across the groove, by transform', () => {
    const kf = /@keyframes load \{([^\n]*)\}\s*\n/.exec(html())?.[1] ?? '';
    const stops = [...kf.matchAll(/([\d.]+)% \{ transform: translateX\(([\d.]+)%\); \}/g)].map((m) => [Number(m[1]) / 100, Number(m[2])]);
    expect(stops.length).toBeGreaterThanOrEqual(8);
    for (const [k, x] of stops) expect(x).toBeCloseTo(smoothstep(k!) * 150, 0);
    expect(kf).not.toContain('margin');
  });
});
