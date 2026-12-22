// Every piece in every state it has, one shelf after the other, to look at and to measure.

import type { Reward } from '../../core/reward';
import { CompareBlock } from '../CompareBlock';
import { Countdown } from '../Countdown';
import { CurrencyPill } from '../CurrencyPill';
import { el, type Kid } from '../el';
import { FlipCard } from '../FlipCard';
import { iconNames } from '../iconList';
import { LevelBadge } from '../LevelBadge';
import { MetaButton, type ButtonOpts } from '../MetaButton';
import { icon } from '../MetaIcon';
import { M } from '../MetaLang';
import type { MetaPanel } from '../panel';
import { PAGES } from '../panelList';
import { ProgressBar } from '../ProgressBar';
import { RedDot } from '../RedDot';
import { RewardTile } from '../RewardTile';
import { RowList } from '../RowList';
import { Stars } from '../Stars';
import { rewardName, type Rarity } from '../words';
import { HOUR, now } from './demoPages';

const shelf = (name: string, ...kids: Kid[]): HTMLElement => el('section', 'm-sec', el('h3', 'm-secTitle', name), el('div', 'm-line', ...kids));
const LABELS = ['claim', 'claimAll', 'claimed', 'go', 'upgrade', 'max', 'free', 'ad', 'buy', 'more', 'flipAll', 'career', 'ok', 'cancel', 'back', 'soldOut'];

/** Buttons, bars and marks. */
export const parts = (): MetaPanel => ({
  title: () => 'Kit',
  build(ctx) {
    const nop = (): void => undefined;
    const b = (o: Partial<ButtonOpts>): HTMLElement => new MetaButton({ label: M('ui.claim'), onTap: nop, ...o }).el;
    const kinds = ['go', 'gold', 'wood'] as const;
    const states: Array<Partial<ButtonOpts>> = [{}, { size: 's' }, { price: { icon: 'rw_gems', n: 12300 } }, { price: { icon: 'rw_gems', n: 300, lacking: true } }, { price: { icon: 'rw_gems', n: 0 } }, { ad: true, tag: '×2' }, { dot: true }, { off: true }];
    ctx.head.append(new CurrencyPill('rw_medal', 340, M('ui.good.medal')).el);
    ctx.body.append(
      ...kinds.map((kind) => shelf(`button ${kind}`, ...states.map((s) => b({ kind, ...s })))),
      shelf('button, busy for a second', b({ label: M('ui.upgrade'), onTap: () => new Promise((r) => setTimeout(r, 1000)) })),
      shelf('words', ...LABELS.map((k) => b({ label: M(`ui.${k}`), size: 's' }))),
      ...[0, 7, 20, 31].map((n) => new ProgressBar(n, 20).el), new ProgressBar(3, 9, '', 'gold').el,
      shelf('pills', new CurrencyPill('rw_crowns', 48200, M('ui.good.crowns')).el, new CurrencyPill('rw_gems', 1_250_000, M('ui.good.gems'), nop).el),
      shelf('marks', new LevelBadge(27).el, new Stars(4, 6).el, new Countdown({ until: now() + 30 * HOUR, now }).el, new Countdown({ until: now() - 1, now }).el, el('span', 'k-dot', new RedDot(true).el), el('span', 'k-dot', new RedDot(7).el), el('span', 'k-dot', new RedDot(140).el)),
      new CompareBlock([{ label: M('ui.power'), now: '1.2M', after: '1.35M' }]).el, new RowList([], M('ui.empty')).el,
    );
    ctx.foot.append(b({ label: M('ui.cancel'), kind: 'wood' }), b({ label: M('ui.upgrade'), price: { icon: 'rw_crowns', n: 123456 } }));
  },
});

/** Rewards: every kind, every rarity, every state, and a card turned. */
export const rewards = (): MetaPanel => ({
  title: () => M('ui.sys.rewards'),
  build(ctx) {
    const kinds: Reward[] = (['crowns', 'gems', 'ticket', 'plans', 'medal', 'shard', 'forge', 'egg', 'xp'] as const).map((k, i) => ({ k, n: 10 ** i }));
    const singles: Reward[] = (['card', 'breakcard', 'relic', 'gear', 'skin', 'piece', 'frame'] as const).map((k) => ({ k, id: 2, n: 1 }));
    const r: Reward = { k: 'gems', n: 50 };
    const cards = ([0, 1, 2, 3] as Rarity[]).map((rarity) => {
      const c = new FlipCard(() => void c.turn({ icon: `rw_card_${rarity}`, name: rewardName({ k: 'card', id: rarity }), n: 4, rarity }));
      if (rarity) c.el.click();
      return c.el;
    });
    ctx.body.append(
      shelf('kinds', ...[...kinds, ...singles].map((x) => new RewardTile(x, { onTap: () => ctx.info(x) }).el)),
      shelf('states', ...(['plain', 'ready', 'taken', 'locked'] as const).flatMap((state) => (['s', 'm', 'l'] as const).map((size) => new RewardTile(r, { state, size }).el))),
      shelf('rarities', ...([0, 1, 2, 3] as Rarity[]).map((rarity) => new RewardTile(r, { rarity }).el)),
      shelf('cards', ...cards),
      shelf('goods', el('p', 'm-prose', [...kinds, ...singles].map((x) => rewardName(x)).join(' · '))),
      shelf('pages', ...PAGES.map((p) => el('span', '', M(`ui.page.${p}`)))),
    );
  },
});

/** Every picture asked for, drawn or still a blank, by name: the artist's checklist. */
export const pictures = (): MetaPanel => ({
  title: () => `${iconNames().length} icons`,
  build(ctx) {
    ctx.body.append(el('div', 'k-icons', ...iconNames().map((n) => el('span', '', icon(n, 'm'), el('small', '', n)))));
  },
});
