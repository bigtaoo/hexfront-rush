// The five pages with something on each, put together from the kit's pieces only: what the sessions'
// own pages are expected to look like. Numbers are made up; the words are the kit's own.

import { BannerCard, type BannerOpts } from '../BannerCard';
import { Countdown } from '../Countdown';
import { el } from '../el';
import type { Cell } from '../GridCell';
import type { IconName } from '../iconList';
import { IconGrid } from '../IconGrid';
import { MetaButton } from '../MetaButton';
import { icon } from '../MetaIcon';
import { M } from '../MetaLang';
import type { MetaPanel, PanelCtx } from '../panel';
import type { PanelId } from '../panelList';
import { ProgressBar } from '../ProgressBar';
import { SideRail } from '../SideRail';
import { TabBar } from '../TabBar';
import { rewardName, type Rarity } from '../words';

export const HOUR = 3_600_000;
export const now = (): number => Date.now();

const banner = (ctx: PanelCtx, id: PanelId, ico: IconName, more: Partial<BannerOpts> = {}): HTMLElement =>
  new BannerCard({ key: id, icon: ico, title: M(`ui.sys.${id.split('.')[0]}`), ...more }, () => ctx.open(id)).el;

export const troops = (n = 18): Cell[] =>
  Array.from({ length: n }, (_, i) => ({
    key: String(i),
    icon: `rw_card_${i}` as IconName,
    name: rewardName({ k: 'card', id: i }),
    rarity: (i % 4) as Rarity,
    ...(i < n - 4
      ? { lv: 1 + ((i * 7) % 30), bar: { value: (i * 13) % 40, max: 20 }, dot: i % 5 === 1 }
      : { state: 'locked' as const, hint: M('ui.unlockAt', { n: 5 + i }) }),
  }));

const battle = (): MetaPanel => ({
  build(ctx) {
    const left = new SideRail('left', [
      { key: 'shop.first', icon: 'in_first', label: M('ui.sys.shop'), dot: true },
      { key: 'pass', icon: 'in_pass', label: M('ui.sys.pass') },
      { key: 'shop.offer', icon: 'in_offer', label: M('ui.sys.shop'), clock: new Countdown({ until: now() + 5 * HOUR, now }).el },
    ], (k) => ctx.open(k as PanelId));
    const right = new SideRail('right', [
      { key: 'tasks', icon: 'in_tasks', label: M('ui.sys.tasks'), dot: 3 },
      { key: 'tasks.checkin', icon: 'in_checkin', label: M('ui.sys.rewards'), dot: true },
      { key: 'idle', icon: 'cart_full', label: M('ui.sys.idle'), dot: true },
      { key: 'recruit', icon: 'in_recruit', label: M('ui.sys.recruit'), dot: 12 },
    ], (k) => ctx.open(k as PanelId));
    const mid = el(
      'div', 'k-mid', icon('tier_king', 'xl'), el('h3', 'm-heroName', M('ui.sys.arena')), new ProgressBar(64, 100).el,
      new MetaButton({ label: M('ui.page.battle'), onTap: () => ctx.toast(M('ui.soon')) }).el,
      new MetaButton({ label: M('ui.sys.arena'), kind: 'wood', onTap: () => ctx.open('arena') }).el,
    );
    ctx.body.append(el('div', 'k-home', left.el, mid, right.el));
  },
});

const units = (): MetaPanel => ({
  build(ctx) {
    ctx.body.append(new IconGrid(troops(), (k) => ctx.open('units.page', k)).el);
    ctx.foot.append(new TabBar([
      { id: 'units', label: M('ui.sys.units') },
      { id: 'commander', label: M('ui.sys.commander'), dot: true },
      { id: 'relics', label: M('ui.sys.relics') },
      { id: 'skins', label: M('ui.sys.skins') },
    ], 'units', (id) => ctx.open(id as PanelId)).el);
  },
});

const city = (): MetaPanel => ({
  build(ctx) {
    const cells = (['castle', 'mine', 'barracks', 'tower'] as const).map((b, i): Cell => ({
      key: b, icon: `bld_${b}`, name: M(i === 1 ? 'ui.sys.idle' : 'ui.sys.city'), lv: 3 + i, bar: { value: 4 * i, max: 10 }, dot: i === 2,
    }));
    const grid = new IconGrid(cells, (k) => ctx.open('city.building', k)).el;
    grid.style.setProperty('--cell', '130px');
    ctx.body.append(grid, banner(ctx, 'idle', 'cart_half', { right: new Countdown({ until: now() + 3 * HOUR, now }).el }));
  },
});

const adventure = (): MetaPanel => ({
  build(ctx) {
    ctx.body.append(
      banner(ctx, 'exped', 'bn_exped', { sub: M('ui.timeUp'), dot: true }),
      banner(ctx, 'arena', 'bn_arena', { right: new Countdown({ until: now() + 80 * HOUR, now }).el }),
      banner(ctx, 'home.adventure', 'bn_elite', { title: M('ui.sys.elite'), locked: M('ui.unlockAt', { n: 20 }) }),
      banner(ctx, 'relics', 'in_relics', { sub: M('ui.soonHint') }),
      banner(ctx, 'mounts', 'in_mounts', { locked: M('ui.unlockAt', { n: 45 }) }),
    );
  },
});

const shop = (): MetaPanel => ({
  build(ctx) {
    ctx.body.append(
      banner(ctx, 'shop.first', 'pack_first', { title: M('ui.good.gems'), sub: M('ui.good.ticket'), right: '×10', dot: true }),
      banner(ctx, 'shop.month', 'pack_month', { title: M('ui.good.crowns') }),
      banner(ctx, 'pass', 'pack_pass'),
      new IconGrid([1, 5, 12, 30, 65, 140].map((n, i): Cell => ({ key: String(i), icon: 'rw_gems', name: M('ui.good.gems'), n: n * 100, rarity: 2 })), () => ctx.info({ k: 'gems', n: 1 })).el,
    );
  },
});

export const PAGES_DEMO = { home: battle, units, city, 'home.adventure': adventure, shop };
