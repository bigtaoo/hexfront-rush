// The codex panel (index.html #codex, D242–D243): the troops, the buildings and the map events,
// each lit once the player has had one and a silhouette until then, and the rewards the
// campaign's stars open -- how far the next one is, the banners and the board themes to pick.

import { RARITY } from '../sim/rules';
import { THEME_KEYS } from '../sim/map';
import { figureSvg, fillFigures } from './atlasFigure';
import { bannerSvg } from './bannerArt';
import { allStars, updateMenu } from './campaignUi';
import { codexCount, codexEntries, codexTally, type CodexEntry, type CodexPage, type CodexStat } from './codex';
import { $ } from './dom';
import type { Game } from './game';
import { T } from './i18n';
import { BANNERS, THEME_FIG, bannerAt, bannerOpen, nextUnlock, pickedTheme, shownBanner, themeAt, themeOpen, unlockProgress } from './unlocks';

type Tab = CodexPage | 'rewards';
const RARITY_KEYS = RARITY.map((r) => `r_${r}`);

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A stat line's value as it reads: a bare number, or a number in its unit's words. */
function statText(s: CodexStat): string {
  if (!s.unit) return String(s.value);
  const vars: Record<string, string | number> = { n: s.value, ...s.vars };
  if (typeof vars.r === 'string') vars.r = T(vars.r);
  return T(s.unit, vars);
}

function entryCard(e: CodexEntry, n: number): string {
  if (!n) {
    // a silhouette and nothing more: no name, no numbers (it is news when it is met)
    return `<div class="cx off">${figureSvg(e.frame, 'sil')}<b>???</b><span>${esc(T('cx_unseen'))}</span></div>`;
  }
  const rar = e.rarity >= 0 ? `<em class="rar r${e.rarity}">${esc(T(RARITY_KEYS[e.rarity]!))}</em>` : '';
  const stats = e.stats.map((s) => `<dt>${esc(T(s.label))}</dt><dd>${esc(statText(s))}</dd>`).join('');
  return `<div class="cx">${figureSvg(e.frame)}<b>${esc(T(e.name))}</b>${rar}<span>${esc(T(e.role))}</span>` +
    `<dl>${stats}</dl><i class="cnt">${esc(T(e.counted, { n }))}</i></div>`;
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
      else g.save.boardTheme = key ?? '';
      g.persist();
      this.changed();
      this.show();
    });
  }

  /** The panel drawn afresh for the tab picked. */
  show(): void {
    const save = this.g.save, stars = allStars(save);
    const tally = codexTally(save.codex);
    $('codexSub').textContent = `${tally.lit}/${tally.total}`;
    $('codexBanner').innerHTML = bannerSvg(shownBanner(save.banner, stars));
    for (const b of $('codexTabs').querySelectorAll<HTMLButtonElement>('button')) {
      const on = b.dataset.tab === this.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    }
    const grid = $('codexGrid');
    grid.classList.toggle('rw', this.tab === 'rewards');
    grid.innerHTML = this.tab === 'rewards'
      ? this.rewards(stars)
      : codexEntries(this.tab).map((e) => entryCard(e, codexCount(save.codex, e.page, e.key))).join('');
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
}
