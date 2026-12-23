// The strip an arena match leaves on the results: what it says, where it is put, and that it is gone
// with them.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { fakeDom, node } from '../ui/test/fakeDom';
import { M } from '../ui/MetaLang';
import { ClimbShow } from './ClimbShow';
import type { Climb } from './Ladder';

let watching: Array<() => void> = [];
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
  watching = [];
  vi.stubGlobal('MutationObserver', class {
    constructor(private readonly f: () => void) {}
    observe(): void {
      watching.push(this.f);
    }
    disconnect(): void {
      watching = watching.filter((f) => f !== this.f);
    }
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const climb = (o: Partial<Climb> = {}): Climb => ({
  won: true, promo: false, from: { rank: 0, pts: 30 }, to: { rank: 0, pts: 45 }, points: 15, more: 0, streak: 1, due: false, fresh: false, ...o,
});

async function rig() {
  const { hub } = metaRig({ level: 2 }), arena = hub.registry.get('arena');
  const panel = node(document.createElement('div')), left = node(document.createElement('div')), stats = node(document.createElement('table'));
  panel.id = 'result';
  left.className = 'resL';
  stats.id = 'resStats';
  Object.assign(stats, { before: (e: never) => panel.insertBefore(e, stats) });
  panel.append(left, stats);
  document.body.append(panel as unknown as Node);
  const g = { state: 'match', hub }, show = new ClimbShow(g);
  show.ready();
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
  const end = async (c: Climb): Promise<void> => {
    g.state = 'result';
    arena.onClimb!(c);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { g, show, panel, left, end, bars: () => panel.querySelectorAll('.m-arena-bar'), says: () => panel.querySelector('.m-arena-bar')!.textContent };
}

describe('the strip', () => {
  it('stands over the stats with the points, which run into the bar', async () => {
    const r = await rig();
    await r.end(climb());
    expect(r.panel.children[1]!.className).toContain('m-arena-bar');
    expect(r.says()).toContain('+15');
    expect(r.says()).toContain('30');
    await vi.advanceTimersByTimeAsync(3000);
    expect(r.says()).toContain('45');
  });

  it('says a streak and what it adds, and a promotion match to come', async () => {
    const r = await rig();
    await r.end(climb({ points: 20, more: 5, streak: 3, due: true, from: { rank: 2, pts: 40 }, to: { rank: 2, pts: 60 } }));
    expect(r.says()).toContain(M('arena.streak', { n: 3 }));
    expect(r.says()).toContain(M('arena.streakMore', { n: '+5' }));
    expect(r.says()).toContain(M('arena.due', { s: `${M('arena.silver')} III` }));
  });

  it('runs over the end of a tier, or of two, and stops at what is left', async () => {
    const r = await rig(), over = vi.fn();
    const seen = async (c: Climb): Promise<string[]> => {
      await r.end(c);
      const out: string[] = [];
      for (let t = 0; t < 4000; t += 20) {
        const now = `${r.panel.querySelector('.m-arena-name')!.textContent} ${r.panel.querySelector('.m-barText')!.textContent}`;
        if (out.at(-1) !== now) out.push(now);
        await vi.advanceTimersByTimeAsync(20);
      }
      over(r.says());
      return out;
    };
    const b = M('arena.bronze');
    expect(await seen(climb({ points: 25, more: 10, streak: 5, from: { rank: 0, pts: 55 }, to: { rank: 1, pts: 20 } })))
      .toEqual([`${b} III 55/60`, `${b} III 60/60`, `${b} II 0/60`, `${b} II 20/60`]);
    expect(over.mock.lastCall![0]).toContain('+25');
    expect(await seen(climb({ points: 130, from: { rank: 0, pts: 5 }, to: { rank: 2, pts: 15 } })))
      .toEqual([`${b} III 5/60`, `${b} III 60/60`, `${b} II 0/60`, `${b} II 60/60`, `${b} I 0/60`, `${b} I 15/60`]);
  });

  it('says nothing of the streak\'s points where they did not go in', async () => {
    const r = await rig();
    await r.end(climb({ points: 5, more: 0, streak: 5, due: true, from: { rank: 2, pts: 55 }, to: { rank: 2, pts: 60 } }));
    expect(r.says()).toContain('+5');
    expect(r.says()).toContain(M('arena.streak', { n: 5 }));
    expect(r.says()).not.toContain('+10');
    await r.end(climb({ points: 17, more: 2, streak: 3, due: true, from: { rank: 2, pts: 43 }, to: { rank: 2, pts: 60 } }));
    expect(r.says()).not.toContain('·');
  });

  it('a big tier comes with its ground; a promotion match lost with what is kept', async () => {
    const r = await rig();
    await r.end(climb({ promo: true, points: 0, from: { rank: 2, pts: 60 }, to: { rank: 3, pts: 0 } }));
    expect(r.says()).toContain(M('arena.newGround', { s: M('arena.ground1') }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(r.says()).toContain(`${M('arena.silver')} III`);
    await r.end(climb({ won: false, promo: true, points: -12, streak: 0, from: { rank: 2, pts: 60 }, to: { rank: 2, pts: 48 } }));
    expect(r.bars()).toHaveLength(1);
    expect(r.says()).toContain(M('arena.promoLost', { n: 80 }));
    expect(r.says()).toContain('−12');
  });

  it('stands under the score where the card\'s halves are side by side', async () => {
    const r = await rig();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    await r.end(climb());
    expect(r.left.querySelectorAll('.m-arena-bar')).toHaveLength(1);
  });

  it('goes with the results, and does not come up over another match', async () => {
    const r = await rig();
    await r.end(climb());
    r.panel.classList.add('hidden');
    for (const f of watching) f();
    expect(r.bars()).toHaveLength(0);
    expect(r.panel.classList.contains('m-arena-on')).toBe(false);
    await r.end(climb());
    r.show.ready();
    expect(r.bars()).toHaveLength(0);
    r.g.state = 'match';
    r.g.state = 'menu';
    expect(watching).toHaveLength(0);
  });
});
