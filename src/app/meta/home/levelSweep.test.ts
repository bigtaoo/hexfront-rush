// What a player sees at each META_LEVEL, over the whole home: scripts/lab/verify/sweep.mjs without a
// browser. A save that has everything meets no page, entry, panel or word of a later release, and
// nothing for money where the host takes none.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fullSave } from '../../../test/fullSave';
import { FakePayments } from '../../../platform/fakePayments';
import type { Payments } from '../../../platform/payments';
import { loadLang, setLang } from '../../../shared/i18n';
import { SYSTEM_LEVEL, type SystemId } from '../core/systems';
import { metaLang } from '../ui/MetaLang';
import { FakeNode } from '../ui/test/fakeNode';
import { panelSystem, type PanelId } from '../ui/panelList';
import { HomeCrawl } from './test/HomeCrawl';
import { homeRig } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));

/** The words that are a later release's own, by the level they come with (sweep.mjs). */
const WORDS = { 2: /竞技场|远征|任务|段位|签到/, 3: /战令|宝石兑换|基金/, 4: /神器|天赋|突破|精英/, 5: /装备|坐骑|皮肤|孵化|兽蛋/ } as const;
const MONEY = /首充|礼包|月卡|去广告|限时特惠|本周特惠|补给包|卡包|基金|至尊|进阶战令|付费|购买|双倍宝石|买|[$€£¥￥₽]|USD|YAN/;

/** Said without money: an achievement's name, and what the expedition sells for its medals. */
const FREE = /招兵买马|^exped\.shop: 购买$/;

beforeAll(async () => {
  setLang('zh');
  await loadLang();
  await metaLang.load();
});
beforeEach(() => {
  vi.useFakeTimers();
  // the small DOM has nothing to roll
  Object.assign(FakeNode.prototype, { scrollIntoView: () => undefined });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function crawl(level: number, payments?: Payments): Promise<HomeCrawl> {
  const r = await homeRig({ level, save: fullSave(), payments });
  r.home.show();
  await r.wait(1000);
  return new HomeCrawl(r).run();
}

describe('the home at each META_LEVEL', () => {
  it.each([1, 2, 3, 4, 5])('level %i shows nothing of a later one', async (level) => {
    const c = await crawl(level);
    const later = (id: string): boolean => SYSTEM_LEVEL[panelSystem(id as PanelId) as SystemId] > level;
    expect(c.panels.filter(later)).toEqual([]);
    expect(c.entries.filter((id) => later(id))).toEqual([]);
    for (const [from, re] of Object.entries(WORDS)) {
      if (Number(from) > level) expect(c.find(re), `level ${level}`).toEqual([]);
      // and it is not that the crawl sees nothing
      else expect(c.find(re).length, `level ${from}'s words at ${level}`).toBeGreaterThan(0);
    }
  });

  it('has nothing for money where the host takes none, and has it where one does', async () => {
    const paid = (c: HomeCrawl): string[] => c.find(MONEY).filter((x) => !FREE.test(x));
    expect(paid(await crawl(5))).toEqual([]);
    const c = await crawl(5, new FakePayments());
    expect(paid(c).length).toBeGreaterThan(20);
    expect(c.panels).toEqual(expect.arrayContaining(['shop.first', 'shop.month', 'shop.noads', 'pass.fund', 'pass.rankfund']));
  });
});
