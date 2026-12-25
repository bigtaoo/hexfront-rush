// One troop: how it looks and what it is for, what its next level costs and changes, its mastery, and
// the rest of its numbers. Everything is written over in place when the save changes, so the button
// under the player's thumb stays the same button from level to level.
//
// The breakthrough is a part of its own (ascend/AscendBlock.ts): its stars in the head, its block under
// the compared numbers, its button beside this one. Until it is open none of them is there.

import { UNIT_KEYS, UNITS, type UnitKey } from '../../../sim/rules';
import { codexCount, codexEntries, type CodexStat } from '../../codex';
import { T } from '../../../shared/i18n';
import { tierOf } from '../../mastery';
import { AscendBlock } from '../ascend/AscendBlock';
import type { MetaDeps } from '../core/metaDeps';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { StatTable } from '../ui/StatTable';
import { decimal, rewardName, rewardRarity } from '../ui/words';
import { MasteryBar } from './MasteryBar';
import { statText } from './statText';
import { unitNumbers } from './unitNumbers';
import './units.css';

/** The numbers that go up with the level: they are compared, not listed. */
const COMPARED: readonly string[] = ['cs_hp', 'cs_dmg'];

/** Which troop `arg` means: its place in UNIT_KEYS, as a number or written, or its key. */
export function unitOf(arg: unknown): number {
  const u = UNIT_KEYS.indexOf(arg as UnitKey);
  const n = u >= 0 ? u : Number(arg);
  return UNIT_KEYS[n] ? n : 0;
}

export class UnitPanel implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, u = unitOf(arg), key = UNIT_KEYS[u]!, card = { k: 'card' as const, id: u };
    const pill = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    const hero = new HeroHead({ icon: rewardIcon(card), name: rewardName(card), rarity: rewardRarity(card) ?? undefined, sub: T(`cxr_${key}`) });
    const stage = el('div', 'm-units-hero', hero.el);
    const cards = new ProgressBar(0, 1);
    cards.el.setAttribute('aria-label', M('ui.good.card'));
    const more = new MetaButton({ label: M('ui.more'), kind: 'wood', size: 's', onTap: () => this.whence(ctx, u) });
    const compared = new CompareBlock([]), rest = new StatTable([]), hint = el('p', 'm-hint m-units-hint');
    const spare = el('p', 'm-hint m-units-hint');
    const mastery = new MasteryBar(key, 0);
    const up = new MetaButton({ label: '', onTap: () => this.raise(ctx, u, stage) });
    const ascend = new AscendBlock(hub, ctx, u);

    const draw = (): void => {
      const units = hub.registry.get('units'), step = units.next(u), crowns = hub.wallet.count('crowns'), held = hub.wallet.count('card', u);
      const fielded = codexCount(hub.save.codex, 'units', key), full = tierOf(fielded, 'units', key) >= 2;
      pill.set(crowns);
      hero.set({ lv: hub.save.meta.unitLv[u], stars: ascend.stars() });
      if (step) cards.set(held, step.cards);
      else cards.set(1, 1, M('ui.max'));
      text(spare, step ? '' : M('units.spare', { n: units.spare(u) }));
      compared.set(this.compared(u));
      mastery.set(key, fielded);
      rest.set(full ? this.rest(u) : []);
      text(hint, full ? '' : T('cx_more'));
      up.set({
        label: M(step ? 'ui.upgrade' : 'ui.max'),
        price: step && { icon: 'rw_crowns', n: step.crowns, lacking: crowns < step.crowns },
        off: !step || !hub.gate.open('units'),
        dot: units.ready(u),
      });
      ascend.draw();
    };
    draw();
    ctx.head.append(pill.el);
    ctx.body.append(el(
      'div', 'm-units-split',
      stage,
      el('div', 'm-sec m-units-nums', el('div', 'm-units-cards', cards.el, more.el), spare, compared.el, ascend.el),
      el('div', 'm-sec m-units-rest', mastery.el, rest.el, hint),
    ));
    ctx.foot.append(up.el, ascend.button.el);
    this.off = [hub.bus.on('open', draw), hub.bus.on('grant', draw), hub.bus.on('spend', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  /** What a level changes: the player's power, and the troop's own numbers as a match has them, with
   *  everything else the player owns in them. */
  private compared(u: number): CompareRow[] {
    const { hub } = this.deps, next = hub.registry.get('units').next(u) ? hub.trial((meta) => void meta.unitLv[u]!++) : null;
    const now = unitNumbers(u, hub.loadout.compile(hub.save, 'quick')), then = next && unitNumbers(u, hub.loadout.compile(next, 'quick'));
    const row = (label: string, icon: CompareRow['icon'], a: number, b?: number): CompareRow => ({ label, icon, now: decimal(a), after: b === undefined ? b : decimal(b) });
    return [
      row(M('ui.power'), 'st_power', hub.power(), next ? hub.power(next) : undefined),
      row(T('cs_hp'), 'st_hp', now.hp, then?.hp),
      row(T('cs_dmg'), 'st_dmg', now.dmg, then?.dmg),
      ...(now.heal ? [row(T('cs_heal'), 'st_heal', now.heal, then?.heal)] : []),
    ];
  }

  /** The troop's other numbers, which no level changes, as the codex has them. */
  private rest(u: number): Array<{ label: string; value: string }> {
    const { hub } = this.deps, key = UNIT_KEYS[u]!;
    // the healer's line tells how often it mends too, so it stays, with what it mends at this level
    const heal = (s: CodexStat): CodexStat => (s.label === 'cs_heal' ? { ...s, vars: { n: UNITS[key].casts, h: decimal(unitNumbers(u, hub.loadout.compile(hub.save, 'quick')).heal) } } : s);
    const { stats } = codexEntries('units').find((e) => e.key === key)!;
    return stats.filter((s) => !COMPARED.includes(s.label)).map((s) => ({ label: T(s.label), value: statText(heal(s)) }));
  }

  private raise(ctx: PanelCtx, u: number, stage: HTMLElement): void {
    const { hub } = this.deps, units = hub.registry.get('units'), step = units.next(u);
    if (!step) return;
    if (units.upgrade(u)) {
      ctx.sound('build');
      stage.classList.remove('up');
      void stage.offsetWidth; // so that a second level in a row jumps again
      stage.classList.add('up');
      return;
    }
    ctx.sound('error');
    const short = step.cards - hub.wallet.count('card', u);
    if (short > 0) ctx.toast(M('units.short', { n: short }), rewardIcon({ k: 'card', id: u }));
    else ctx.toast(M('ui.lacking', { name: M('ui.good.crowns') }), 'rw_crowns');
  }

  /** Where the cards come from. */
  private whence(ctx: PanelCtx, u: number): void {
    const { hub } = this.deps, card = { k: 'card' as const, id: u };
    ctx.info({
      icon: rewardIcon(card),
      name: rewardName(card),
      rarity: rewardRarity(card) ?? undefined,
      text: M('units.source'),
      owned: hub.wallet.count('card', u),
      onSource: hub.gate.open('recruit') ? () => ctx.open('recruit') : undefined,
    });
  }
}
