// The wardrobe: castles and flags, a tab each. A tap on one tries it on in the large picture; the
// buttons under it put it on for good and lead to its own panel (SkinPanel.ts), which is also where it
// is bought and gains its stars. Below, the way to the collection (SetsPage.ts).

import type { MetaDeps } from '../core/metaDeps';
import { BannerCard } from '../ui/BannerCard';
import { el, text } from '../ui/el';
import type { Cell } from '../ui/GridCell';
import { IconGrid } from '../ui/IconGrid';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { TabBar } from '../ui/TabBar';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import { hasPiece, idsOf, pctOf, PIECE_IDS, rowOf, starsOf, type SkinKind } from './skinBook';
import { SkinStage } from './SkinStage';
import { gift, plainIcon, plainName, skinIcon, skinName, whence, whenceShort } from './skinText';
import './skins.css';

export class SkinsPage implements MetaPanel {
  private off = (): void => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  /** `arg` 'flag' opens the flags. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, skins = hub.registry.get('skins');
    // what is tried on, of each kind; what is worn to begin with
    const tried: Record<SkinKind, number> = { castle: skins.worn('castle'), flag: skins.worn('flag') };
    const kind = (): SkinKind => (tabs.current === 'flag' ? 'flag' : 'castle');
    const tabs = new TabBar([], arg === 'flag' ? 'flag' : 'castle', () => draw());
    const stage = new SkinStage();
    const grid = new IconGrid([], (key) => {
      tried[kind()] = Number(key);
      draw();
    });
    const hint = el('p', 'm-hint m-skins-hint');
    const sets = new BannerCard({ key: 'sets', icon: 'in_sets', title: M('skins.sets') }, () => ctx.open('skins.sets'));
    const wear = new MetaButton({ label: '', kind: 'wood', onTap: () => {
      const id = tried[kind()];
      ctx.sound((id < 0 ? skins.bare(kind()) : skins.wear(id)) ? 'build' : 'error');
    } });
    const more = new MetaButton({ label: M('skins.open'), onTap: () => ctx.open('skins.page', tried[kind()]) });

    const draw = (): void => {
      const { save } = hub, k = kind(), id = tried[k], stars = id < 0 ? 0 : starsOf(save, id), worn = skins.worn(k) === id;
      const calls = (of: SkinKind): boolean => idsOf(of).some((x) => skins.calls(x));
      tabs.set([{ id: 'castle', label: M('skins.tab.castle'), dot: calls('castle') }, { id: 'flag', label: M('skins.tab.flag'), dot: calls('flag') }]);
      stage.set({
        kind: k, id, stars,
        sub: id < 0 ? '' : stars ? gift(rowOf(id).stat, pctOf(id, stars)) : whence(id, hub.clock.season, hub.till.none),
        flag: k === 'castle' ? skins.worn('flag') : -1,
      });
      grid.set(this.cells(k, id));
      text(hint, M(k === 'castle' ? 'skins.own' : 'skins.flagNote'));
      sets.set({
        key: 'sets', icon: 'in_sets', title: M('skins.sets'), dot: skins.callsPieces(),
        right: `${PIECE_IDS.filter((p) => hasPiece(save, p)).length}/${PIECE_IDS.length}`,
      });
      wear.set({ label: M(worn ? 'skins.worn' : 'skins.wear'), off: worn });
      more.set({ dot: id >= 0 && skins.calls(id) });
      // last: a button's set() writes its classes afresh
      wear.el.classList.toggle('hidden', id >= 0 && !stars);
      more.el.classList.toggle('hidden', id < 0);
    };
    draw();
    tabs.el.classList.add('m-skins-tabs');
    ctx.body.append(tabs.el, el('div', 'm-skins-split', stage.el, el('div', 'm-sec m-skins-shelf', grid.el, hint, sets.el)));
    ctx.foot.append(wear.el, more.el);
    this.off = skins.watch(draw);
  }

  drop(): void {
    this.off();
  }

  private cells(kind: SkinKind, tried: number): Cell[] {
    const { hub } = this.deps, { save } = hub, skins = hub.registry.get('skins'), worn = skins.worn(kind);
    const inUse = M('skins.worn');
    const plain: Cell = { key: '-1', icon: plainIcon(kind), name: plainName(kind), state: tried < 0 ? 'on' : 'plain', ...(worn < 0 ? { hint: inUse } : {}) };
    return [plain, ...idsOf(kind).map((id): Cell => {
      const stars = starsOf(save, id), cell = { key: String(id), icon: skinIcon(id), name: skinName(id) };
      // one not owned keeps its lock while it is tried on: the large picture shows that it is
      if (!stars) return { ...cell, state: 'locked', hint: whenceShort(id) };
      return {
        ...cell,
        state: id === tried ? 'on' : 'plain',
        bar: { value: stars, max: E.starMax },
        ...(id === worn ? { hint: inUse } : {}),
        dot: skins.calls(id),
      };
    })];
  }
}
