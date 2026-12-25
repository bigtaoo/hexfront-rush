// The two places where the game and its page wiring do otherwise for the new home (matchLoop.ts `frame`,
// pageWiring.ts), each run as it is on a stand-in for the rest of the game.

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Platform } from '../../../platform/types';
import type { Game } from '../../game';
import { MatchLoop } from '../../matchLoop';
import { PageWiring } from '../../pageWiring';
import { FakeNode } from '../ui/test/fakeNode';
import { homePage } from './test/homeRig';

vi.mock('../../pauseMenu', () => ({ PauseMenu: class {} }));
vi.mock('../../panelKeys', () => ({ panelFocus: { trap: () => undefined } }));
vi.mock('../../dom', async (real) => ({ ...(await real<object>()), applyTexts: vi.fn(), updateMuteIcon: vi.fn(), updateShare: vi.fn(), refit: vi.fn() }));
afterEach(() => void vi.unstubAllGlobals());

describe('a frame of the game', () => {
  const frame = (home: { asleep: boolean; still: boolean }) => {
    const f = {
      meta: { home }, mode: 'demo', state: 'menu', paused: false, ui: {}, watchMode: { speed: 1, update: vi.fn() }, dev: { speed: 1 },
      sound: { update: vi.fn() }, timers: { demo: vi.fn(), update: vi.fn() }, hints: { update: vi.fn() }, controls: { keyPan: vi.fn() },
      renderer: { draw: vi.fn() }, canLook: () => false,
      input: null, eng: { tick: 0 }, source: { backlog: () => 0, take: vi.fn(() => null) },
    };
    // long enough for one tick: the engine asks for its commands once
    new MatchLoop(f as unknown as Game).frame({ deltaMS: 40 });
    return { engine: f.source.take.mock.calls.length, hints: f.hints.update.mock.calls.length, drawn: f.renderer.draw.mock.calls.length, sound: f.sound.update.mock.calls.length };
  };

  it('plays the demo match behind the old menu', () => {
    expect(frame({ asleep: false, still: false })).toEqual({ engine: 1, hints: 1, drawn: 1, sound: 1 });
  });

  it('runs no engine behind the new home, and draws nothing once its board is drawn', () => {
    expect(frame({ asleep: false, still: true })).toEqual({ engine: 0, hints: 0, drawn: 1, sound: 1 });
    expect(frame({ asleep: true, still: true })).toEqual({ engine: 0, hints: 0, drawn: 0, sound: 1 });
  });
});

describe('the buttons on the way back', () => {
  function rig(home: { briefed: boolean; lesson: boolean }, match: object) {
    const { body } = homePage(), nodes = new Map<string, FakeNode>();
    Object.assign(document, {
      addEventListener: vi.fn(), hidden: false, fonts: { ready: new Promise(() => {}) },
      // every button of the page is there, whichever one is asked for
      getElementById: (id: string) => {
        const e = nodes.get(id) ?? Object.assign(new FakeNode('button'), { id });
        if (!nodes.has(id)) body.append(e);
        nodes.set(id, e);
        return e;
      },
    });
    const said: string[] = [], quota = { adless: (): boolean => false };
    const stub = (over: object): object => new Proxy(over, { get: (o, k) => (k in o ? o[k as keyof typeof o] : vi.fn()) });
    const g = {
      match, chapter: 3, save: {}, meta: { home }, uploads: null, hub: { quota },
      app: { canvas: {} }, sound: stub({}), pause: stub({}), controls: stub({}), online: stub({}), watchMode: stub({ toWatch: () => ({}) }),
      ads: stub({ afterAd: (f: () => void) => f(), whenFree: (f: () => void) => (said.push('no ad'), f()) }),
      watch: () => void said.push('replay'),
      toMenu: () => void said.push('menu'),
      screens: stub({ menu: () => void said.push('menu'), campaign: (ch: number) => void said.push(`map ${ch}`), brief: (m: { id: number }) => void said.push(`brief ${m.id}`) }),
    };
    new PageWiring(g as unknown as Game, stub({ adless: () => true }) as Platform, () => undefined);
    return Object.assign((id: string): string[] => {
      nodes.get(id)!.click();
      return said.splice(0);
    }, { quota });
  }
  const stage = (id: number) => ({ kind: 'stage', id });

  it('a brief goes back to where it was opened', () => {
    expect(rig({ briefed: true, lesson: false }, stage(4))('briefBack')).toEqual(['menu']);
    expect(rig({ briefed: false, lesson: false }, stage(4))('briefBack')).toEqual(['map 3']);
  });

  it('a replay is opened with no ad before it, and the platform is asked whether it has any (D658, D660)', () => {
    const r = rig({ briefed: false, lesson: false }, stage(4));
    expect([r('watchBtn'), r.quota.adless()]).toEqual([['no ad', 'replay'], true]);
  });

  it('the tutorial\'s results lead home while there is a troop to raise, every other to the next stage', () => {
    expect(rig({ briefed: false, lesson: true }, stage(0))('nextBtn')).toEqual(['menu']);
    expect(rig({ briefed: false, lesson: false }, stage(0))('nextBtn')).toEqual(['menu', 'brief 1']);
    expect(rig({ briefed: false, lesson: true }, stage(4))('nextBtn')).toEqual(['menu', 'brief 5']);
  });
});
