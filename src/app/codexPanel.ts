// The codex panel (index.html #codex, D242–D243): the troops, the buildings and the map events,
// each lit once the player has had one and a silhouette until then, and the rewards the
// campaign's stars open -- how far the next one is, the banners and the board themes to pick.
// Since D301–D303 each entry has three mastery tiers (mastery.ts): tier 1 shows its first two
// numbers, tier 2 all of them, tier 3 a gold rim; the title counts the tiers, and the rewards tab
// has the mastery's own ladder (titles, banner colours) and the troop that stands by the logo.
// Once the meta game's troops are open (D383) their page is where the troops are, mastery included:
// the troops' tab goes, and the castle guard, no troop of the player's, stands with the buildings.

import { RARITY } from '../sim/rules';
import { THEME_KEYS } from '../sim/map';
import { figureSvg, fillFigures } from './atlasFigure';
import { bannerSvg } from './bannerArt';
import { allStars, updateMenu } from './campaignUi';
import { codexCount, codexEntries, type CodexEntry, type CodexPage } from './codex';
import { $ } from './dom';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { TIERS, masteryTotal, nextAt, tierOf, topUnit } from './mastery';
import { statText } from './meta/units/statText';
import { PAINTS, TITLE_COUNT, masteryProgress, nextMasteryReward, paintAt, paintOpen, shownPaint, shownTitle, titleAt, titleOpen } from './masteryRewards';
import { BANNERS, THEME_FIG, bannerAt, bannerOpen, nextUnlock, pickedTheme, shownBanner, themeAt, themeOpen, unlockProgress } from './unlocks';

type Tab = CodexPage | 'rewards';
const RARITY_KEYS = RARITY.map((r) => `r_${r}`);
/** The numbers a tier-1 card shows (the rest come with tier 2). */
const FIRST_STATS = 2;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function entryCard(e: CodexEntry, n: number): string {
  if (!n) {
    // a silhouette and nothing more: no name, no numbers (it is news when it is met)
    return `<div class="cx off">${figureSvg(e.frame, 'sil')}<b>???</b><span>${esc(T('cx_unseen'))}</span></div>`;
  }
  const tier = tierOf(n, e.page, e.key), next = nextAt(n, e.page, e.key);
  const rar = e.rarity >= 0 ? `<em class="rar r${e.rarity}">${esc(T(RARITY_KEYS[e.rarity]!))}</em>` : '';
  const shown = tier >= 2 ? e.stats : e.stats.slice(0, FIRST_STATS);
  const stats = shown.map((s) => `<dt>${esc(T(s.label))}</dt><dd>${esc(statText(s))}</dd>`).join('');
  const more = shown.length < e.stats.length ? `<p class="more">${esc(T('cx_more'))}</p>` : '';
  const pips = Array.from({ length: TIERS }, (_, i) => `<i${i < tier ? ' class="on"' : ''}></i>`).join('');
  const count = esc(T(e.counted, { n })) + (next ? ` <small>/ ${next}</small>` : '');
  return `<div class="cx t${tier}">${figureSvg(e.frame)}<b>${esc(T(e.name))}</b>${rar}<span>${esc(T(e.role))}</span>` +
    `<dl>${stats}</dl>${more}<i class="cnt"><span class="pips" role="img" aria-label="${esc(T('cx_mastery', { n: tier, m: TIERS }))}">${pips}</span>${count}</i></div>`;
}

/** A tab's entries; with the troops on a page of their own, the guard is the first of the buildings. */
function entriesOf(page: CodexPage, moved: boolean): CodexEntry[] {
  const guard = moved && page === 'builds' ? codexEntries('units').filter((e) => e.key === 'guard') : [];
  return [...guard, ...codexEntries(page)];
}

export class CodexPanel {
  private tab: Tab = 'units';

  constructor(
    private readonly g: Game,
    /** The lobby's banner and theme row, after a pick here. */
    private readonly changed: () => void,
  ) {}

  wire(): void {
    const g = this.g;
    const tap = () => {
      g.sound.unlock();
      g.sound.play('tap');
    };
    $('codexBtn').addEventListener('click', () => {
      tap();
      g.state = 'campaign';
      this.show();
      g.show('codex');
    });
    $('codexBack').addEventListener('click', () => {
      tap();
      g.state = 'menu';
      g.show('menu');
      updateMenu(g.save, g.online.available());
    });
    for (const b of $('codexTabs').querySelectorAll<HTMLButtonElement>('button')) {
      b.addEventListener('click', () => {
        tap();
        this.tab = (b.dataset.tab as Tab) ?? 'units';
        this.show();
      });
    }
    $('codexGrid').addEventListener('click', (ev) => {
      const b = (ev.target as Element | null)?.closest?.<HTMLButtonElement>('button[data-pick]');
      if (!b || b.disabled) return;
      tap();
      const [kind, key] = (b.dataset.pick ?? '').split(':');
      if (kind === 'banner') g.save.banner = Number(key) || 0;
      else if (kind === 'title') g.save.title = Number(key) || 0;
      else if (kind === 'paint') g.save.paint = Number(key) || 0;
      else g.save.boardTheme = key ?? '';
      g.persist();
      this.changed();
      this.show();
    });
  }

  /** The panel drawn afresh for the tab picked. */
  show(): void {
    const save = this.g.save, stars = allStars(save), moved = this.g.hub.gate.open('units');
    if (moved && this.tab === 'units') this.tab = 'builds';
    const m = masteryTotal(save.codex);
    $('codexSub').textContent = T('cx_mastery', { n: m.tiers, m: m.max });
    $('codexBanner').innerHTML = bannerSvg(shownBanner(save.banner, stars), '', shownPaint(save.paint, m.tiers));
    for (const b of $('codexTabs').querySelectorAll<HTMLButtonElement>('button')) {
      const on = b.dataset.tab === this.tab;
      b.classList.toggle('on', on);
      b.classList.toggle('hidden', moved && b.dataset.tab === 'units');
      b.setAttribute('aria-selected', String(on));
    }
    const grid = $('codexGrid');
    grid.classList.toggle('rw', this.tab === 'rewards');
    grid.innerHTML = this.tab === 'rewards'
      ? this.rewards(stars) + this.mastery(m.tiers)
      : entriesOf(this.tab, moved).map((e) => entryCard(e, codexCount(save.codex, e.page, e.key))).join('');
    fillFigures(grid);
    grid.scrollTop = 0;
  }

  /** The rewards tab: the bar to the next unlock, then the banners and the themes to pick from. */
  private rewards(stars: number): string {
    const save = this.g.save, p = unlockProgress(stars), next = nextUnlock(stars);
    const head = next
      ? T('unlLeft', { n: p.left, t: next.kind === 'banner' ? T('cx_bannerN', { n: next.key + 1 }) : T(`th_${next.key}`) })
      : T('unlAll');
    const bar = `<div class="unlBar" role="progressbar" aria-valuemin="${p.from}" aria-valuemax="${p.to}" aria-valuenow="${stars}">` +
      `<div style="width:${Math.round(p.frac * 100)}%"></div><span>★ ${stars}${next ? ` / ${p.to}` : ''}</span></div>`;
    const picked = shownBanner(save.banner, stars);
    const banners = BANNERS.map((_, i) => {
      const open = bannerOpen(i, stars), name = T('cx_bannerN', { n: i + 1 });
      const label = open ? name : T('th_locked', { t: name, n: bannerAt(i) });
      return `<button class="pick${i === picked ? ' on' : ''}" data-pick="banner:${i}" aria-label="${esc(label)}" aria-pressed="${i === picked}"${open ? '' : ' disabled'}>` +
        `${bannerSvg(i, open ? '' : 'sil')}${open ? '' : `<i class="lk">★${bannerAt(i)}</i>`}</button>`;
    }).join('');
    const theme = pickedTheme(save.boardTheme, stars);
    const themes = ['', ...THEME_KEYS].map((k) => {
      const open = !k || themeOpen(k, stars), name = k ? T(`th_${k}`) : T('th_any');
      const label = open ? name : T('th_locked', { t: name, n: themeAt(k) });
      const pic = k ? figureSvg(THEME_FIG[k]!, open ? '' : 'sil') : '<b>?</b>';
      return `<button class="pick th${k === theme ? ' on' : ''}" data-pick="theme:${k}" aria-label="${esc(label)}" aria-pressed="${k === theme}"${open ? '' : ' disabled'}>` +
        `${pic}<span>${esc(name)}</span>${open ? '' : `<i class="lk">★${themeAt(k)}</i>`}</button>`;
    }).join('');
    return `<p class="unlHead">${esc(head)}</p>${bar}` +
      `<h3>${esc(T('cx_banners'))}</h3><div class="picks">${banners}</div>` +
      `<h3>${esc(T('cx_themes'))}</h3><p class="unlNote">${esc(T('cx_themeNote'))}</p><div class="picks">${themes}</div>`;
  }

  /** The rewards tab's second half: the mastery's bar to its next reward, the titles and the
   *  banner's colours to pick, and which troop stands beside the logo. */
  private mastery(tiers: number): string {
    const save = this.g.save, p = masteryProgress(tiers), next = nextMasteryReward(tiers);
    const name = (k: 'title' | 'paint', i: number) => (k === 'title' ? T(`ttl_${i}`) : i ? T('cx_paintN', { n: i }) : T('cx_paint0'));
    const head = next ? T('mxLeft', { n: p.left, t: name(next.kind, next.key) }) : T('unlAll');
    const bar = `<div class="unlBar mx" role="progressbar" aria-valuemin="${p.from}" aria-valuemax="${p.to}" aria-valuenow="${tiers}">` +
      `<div style="width:${Math.round(p.frac * 100)}%"></div><span>◆ ${tiers}${next ? ` / ${p.to}` : ''}</span></div>`;
    const title = shownTitle(save.title, tiers);
    const titles = Array.from({ length: TITLE_COUNT }, (_, i) => {
      const open = titleOpen(i, tiers), label = open ? name('title', i) : T('mxLocked', { t: name('title', i), n: titleAt(i) });
      return `<button class="pick ttl${i === title ? ' on' : ''}" data-pick="title:${i}" aria-label="${esc(label)}" aria-pressed="${i === title}"${open ? '' : ' disabled'}>` +
        `<span>${esc(open ? name('title', i) : '???')}</span>${open ? '' : `<i class="lk">◆${titleAt(i)}</i>`}</button>`;
    }).join('');
    const banner = shownBanner(save.banner, allStars(save)), paint = shownPaint(save.paint, tiers);
    const paints = PAINTS.map((_, i) => {
      const open = paintOpen(i, tiers), label = open ? name('paint', i) : T('mxLocked', { t: name('paint', i), n: paintAt(i) });
      return `<button class="pick${i === paint ? ' on' : ''}" data-pick="paint:${i}" aria-label="${esc(label)}" aria-pressed="${i === paint}"${open ? '' : ' disabled'}>` +
        `${bannerSvg(banner, open ? '' : 'sil', i)}${open ? '' : `<i class="lk">◆${paintAt(i)}</i>`}</button>`;
    }).join('');
    const top = topUnit(save.codex);
    const fig = top
      ? `<p class="mxFig">${figureSvg(`${top}_blue`)}<span>${esc(T('cx_figure', { u: T(`u_${top}`) }))}</span></p>`
      : `<p class="mxFig">${figureSvg('guard_blue')}<span>${esc(T('cx_figureNone'))}</span></p>`;
    return `<h3>${esc(T('cx_mastered'))}</h3><p class="unlHead">${esc(head)}</p>${bar}` +
      `<h3>${esc(T('cx_titles'))}</h3><div class="picks">${titles}</div>` +
      `<h3>${esc(T('cx_paints'))}</h3><div class="picks">${paints}</div>${fig}`;
  }
}
