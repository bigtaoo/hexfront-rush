// The talent tree on one screen: three lines side by side, five tiers down, two nodes on each. A tap
// chooses a node and shows what one more point changes, in the node and in the player's power; the
// points themselves go in with the buttons under it, so a tap on the tree never spends anything.

import { TALENT_ECONOMY as E } from '../core/economy/talent';
import type { MetaDeps } from '../core/metaDeps';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { Countdown } from '../ui/Countdown';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, fill, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { sentences } from '../ui/words';
import { NodeTile } from './NodeTile';
import { lineIcon, lineName, nodeIcon, nodeName, nodeValue, nodeWhose } from './nodeWords';
import { LINES, SPOTS, TalentTree, TIERS } from './talentTree';
import './talent.css';

const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="3"/>' +
  '<rect x="4" y="10.5" width="16" height="11" rx="2.5" fill="currentColor"/></svg>';

/** The gate over a tier: what its line still needs before the tier opens. */
interface Gate {
  el: HTMLElement;
  n: HTMLElement;
  /** A node behind it. */
  at: number;
}

export class TalentPanel implements MetaPanel {
  private off: Array<() => void> = [];
  /** The chosen node. It outlives a change of language, which builds the panel anew. */
  private at = -1;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, talent = hub.registry.get('talent');
    if (!SPOTS[this.at]) this.at = SPOTS[Number(arg ?? NaN)] ? Number(arg) : this.first();
    const pill = new CurrencyPill('in_talent', 0, M('talent.free'));
    const tiles = SPOTS.map((s) => new NodeTile(s, () => {
      this.at = s.at;
      draw();
    }));
    const gates: Gate[] = [], counts = LINES.map(() => el('b', 'm-talent-sum'));
    const name = el('b', 'm-talent-name'), whose = el('span', 'm-talent-whose'), compared = new CompareBlock([]), hint = el('p', 'm-hint m-talent-hint');
    const one = new MetaButton({ label: '', onTap: () => this.raise(ctx, tiles, 1) });
    const many = new MetaButton({ label: '', kind: 'gold', onTap: () => this.raise(ctx, tiles, E.points) });
    const back = new MetaButton({ label: M('talent.reset'), kind: 'wood', size: 's', onTap: () => this.reset(ctx) });

    const soon = new Countdown({ until: 0, now: () => hub.clock.now(), words: (t) => M('talent.later', { t }), onEnd: () => draw() });
    const draw = (): void => {
      const now = hub.clock.now(); // a panel left open past midnight: yesterday's points count now
      const points = talent.points(), free = talent.free(), open = hub.gate.open('talent'), lv = points[this.at]!, spot = SPOTS[this.at]!;
      const room = open ? talent.room(this.at) : 0, missing = TalentTree.missing(points, this.at);
      pill.set(free);
      tiles.forEach((t, at) => t.set({ lv: points[at]!, missing: TalentTree.missing(points, at), ready: open && talent.room(at) > 0, on: at === this.at }));
      counts.forEach((c, line) => text(c, String(TalentTree.spent(points, line))));
      for (const g of gates) {
        const need = TalentTree.missing(points, g.at);
        g.el.classList.toggle('shut', need > 0);
        text(g.n, need > 0 ? String(need) : '');
      }
      text(name, nodeName(spot));
      text(whose, nodeWhose(spot));
      compared.set(this.compared(lv));
      const says = this.hint(lv, missing, free);
      if (says === null) {
        soon.set({ until: now + hub.clock.left('day') });
        if (soon.el.parentNode !== hint) fill(hint, soon.el);
      } else {
        soon.stop();
        text(hint, says);
      }
      one.set({ label: M(lv >= E.points ? 'ui.max' : 'ui.upgrade'), off: room < 1 });
      many.set({ label: `+${room}`, off: room < 2 });
      many.el.classList.toggle('gone', room < 2);
      back.set({ off: !open || !points.some((n) => n > 0) });
    };

    const lines = LINES.map((id, line) => {
      const column = el('section', `m-talent-line ${id}`, el('h3', 'm-talent-head', icon(lineIcon(line)), el('span', 'm-talent-title', lineName(line)), counts[line]!));
      for (let tier = 0; tier < TIERS; tier++) {
        const row = SPOTS.filter((s) => s.line === line && s.tier === tier);
        if (tier) {
          const lock = el('i', 'm-talent-lock'), n = el('b'), gate = el('div', 'm-talent-gate', el('span', '', lock, n));
          lock.innerHTML = LOCK;
          gate.setAttribute('aria-hidden', 'true'); // the tiles behind it say that they are locked
          gates.push({ el: gate, n, at: row[0]!.at });
          column.append(gate);
        }
        column.append(el('div', 'm-talent-tier', ...row.map((s) => tiles[s.at]!.el)));
      }
      return column;
    });
    draw();
    ctx.head.append(pill.el);
    ctx.body.append(el(
      'div', 'm-talent',
      el('div', 'm-talent-lines', ...lines),
      el('div', 'm-talent-info', el('div', 'm-talent-what', name, whose), compared.el, hint, el('div', 'm-talent-do', back.el, many.el, one.el)),
    ));
    this.off = [
      hub.bus.on('open', draw), hub.bus.on('grant', draw), hub.bus.on('level', draw),
      hub.bus.on('talentUp', draw), hub.bus.on('talentReset', draw), () => soon.stop(),
    ];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  /** Where the panel opens: the deepest node that takes a point, in the line that holds the most. */
  private first(): number {
    const talent = this.deps.hub.registry.get('talent'), points = talent.points();
    const ready = SPOTS.filter((s) => talent.room(s.at) > 0);
    ready.sort((a, b) => TalentTree.spent(points, b.line) - TalentTree.spent(points, a.line) || b.tier - a.tier || a.at - b.at);
    return ready[0]?.at ?? 0;
  }

  /** What one more point changes. Shown for a node that is still locked too, and with none left to
   *  spend: it is what the player is saving for. */
  private compared(lv: number): CompareRow[] {
    const { hub } = this.deps, spot = SPOTS[this.at]!, more = lv < E.points;
    return [
      { label: M('talent.effect'), icon: nodeIcon(spot), now: nodeValue(spot, lv), after: more ? nodeValue(spot, lv + 1) : undefined },
      { label: M('ui.power'), icon: 'st_power', now: String(hub.power()), after: more ? String(hub.registry.get('talent').powerWith(this.at, 1)) : undefined },
    ];
  }

  /** What keeps a point out of the node; null when it counts from tomorrow on only (`soon`). */
  private hint(lv: number, missing: number, free: number): string | null {
    const talent = this.deps.hub.registry.get('talent'), full = lv >= E.points;
    if (!full && missing > 0) return M('talent.shut', { n: missing });
    if (talent.late(this.at) > 0 || (!full && free > 0 && talent.waits(this.at))) return null;
    return full || free > 0 ? '' : M('talent.none');
  }

  private raise(ctx: PanelCtx, tiles: readonly NodeTile[], n: number): void {
    const at = this.at;
    if (!this.deps.hub.registry.get('talent').raise(at, n)) return ctx.sound('error');
    ctx.sound('build');
    tiles[at]!.hop();
  }

  private async reset(ctx: PanelCtx): Promise<void> {
    const talent = this.deps.hub.registry.get('talent'), n = talent.points().reduce((a, b) => a + b, 0);
    if (!(await ctx.confirm({ title: M('talent.ask'), text: sentences(M('talent.askText', { n }), ...(talent.paysOutside() ? [M('talent.askLate')] : [])), ok: M('talent.reset') }))) return;
    if (talent.reset() && ctx.alive) ctx.sound('build');
  }
}
