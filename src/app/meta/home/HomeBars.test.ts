// The bars on the real home: the purse is a way to the shop once there is one, and an upgrade made in
// a panel is seen at the top when the panel has gone.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTER_MS, EXIT_MS } from '../ui/PanelStack';
import { FakeNode } from '../ui/test/fakeNode';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(FakeNode.prototype, { scrollIntoView: () => undefined });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function up(taught = true) {
  const save = played(1);
  save.tutorialDone = taught;
  const r = await homeRig({ level: 5, save });
  r.home.show();
  await r.wait(ENTER_MS);
  return r;
}

describe('the bar over the pages', () => {
  it('leads from the crowns and the gems to the shop, once it is open', async () => {
    expect((await up(false)).all('.m-purse .m-plus').length).toBe(0);
    const r = await up();
    expect(r.all('.m-purse .m-plus').length).toBe(2);
    r.press(r.q('.m-purse .m-pill')!);
    await r.wait(ENTER_MS);
    expect(r.home.shell.current).toBe('shop');
  });

  it('keeps the power back while a panel is up', async () => {
    const r = await up(), shown = (): string => r.q('.m-powerN')!.textContent, was = shown();
    r.home.shell.openPanel('commander');
    await r.wait(ENTER_MS);
    r.save.meta.unitLv[0] = 9;
    r.hub.persist();
    r.hub.bus.emit('unitUp', { id: 0, lv: 9 } as never);
    expect(shown()).toBe(was);
    r.home.shell.stack.closeAll();
    await r.wait(EXIT_MS);
    expect(shown()).not.toBe(was);
  });
});
