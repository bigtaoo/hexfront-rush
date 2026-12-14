// The long game outside the matches (D242–D244): the unit codex's counts, the cosmetics the
// campaign's stars unlock, and the lobby's title drawn from the board's own toys. Game owns one;
// it reads the engine's events after each tick (Game.simStep) and the results bank them
// (result.ts), so nothing here touches the sim or the board's drawing. The match's own counts
// are kept apart until the match is counted: a match left halfway (or watched as a replay, or the
// lobby's demo) puts nothing in the codex.

import type { Engine } from '../sim/engine';
import type { SimEvent } from '../sim/types';
import { generateMap, THEME_KEYS } from '../sim/map';
import { bannerSvg } from './bannerArt';
import { allStars, type MatchKind } from './campaignUi';
import { CodexPanel } from './codexPanel';
import { $ } from './dom';
import { figureSvg, fillFigures } from './atlasFigure';
import type { Game } from './game';
import { T } from './i18n';
import { bank, freshCodex, type Codex } from './metaSave';
import { THEME_FIG, newUnlocks, pickedTheme, shownBanner, themeAt, themeOpen, type Unlock } from './unlocks';

/** How many seeds the quick match tries for the theme picked (three themes: about three tries). */
const SEED_TRIES = 64;

const add = (t: Record<string, number>, k: string | undefined): void => {
  if (k) t[k] = (t[k] ?? 0) + 1;
};

/** What this tick's events add to the codex for `me` (exported for the tests). */
export function tallyEvents(events: readonly SimEvent[], me: number, c: Codex): void {
  for (const e of events) {
    if (e.team !== me) continue;
    switch (e.type) {
      case 'spawn': add(c.units, e.unit); break;
      case 'built': add(c.builds, e.kind); break;
      case 'barracks': add(c.builds, 'barracks'); break;
      case 'mysteryWin': case 'mysteryNothing': add(c.builds, 'mystery'); break;
      case 'mapEvent': add(c.events, e.kind); break;
      default: break;
    }
  }
}

export class Meta {
  /** The engine the counts are for; a new one starts them afresh. */
  private eng: Engine | null = null;
  private tally: Codex = freshCodex();
  /** What the last counted match unlocked, for its results (notice). */
  private fresh: Unlock[] = [];
  private readonly panel: CodexPanel;

  constructor(private readonly g: Game) {
    this.panel = new CodexPanel(g, () => this.refresh());
  }

  private stars(): number {
    return allStars(this.g.save);
  }

  wire(): void {
    const save = this.g.save;
    // a save from before the codex: what the stars have opened so far is not news
    if (save.starsSeen < 0) save.starsSeen = this.stars();
    this.title();
    this.panel.wire();
    this.refresh();
    // the tray's theme row is drawn as the tray opens, with the stars as they stand then
    $('quickBtn').addEventListener('click', () => this.themeRow());
  }

  /** The lobby's title: the guard and the ogre were painted pictures beside the logo, in another
   *  hand than the toys on the board; now they are the board's own toys (atlasFigure.ts). */
  private title(): void {
    const t = document.querySelector('#menu .title');
    if (!t) return;
    for (const [cls, frame] of [['l', 'guard_blue'], ['r', 'ogre_red']] as const) {
      const old = t.querySelector(`img.${cls}`);
      if (old) old.outerHTML = figureSvg(frame, cls);
    }
    fillFigures(t);
  }

  /** The lobby's banner (on the codex's button) and the tray's theme row, from the save. */
  refresh(): void {
    const icon = document.getElementById('codexIcon');
    if (icon) icon.innerHTML = bannerSvg(shownBanner(this.g.save.banner, this.stars()));
    this.themeRow();
  }

  /** The quick match's tray: a row of themes over the difficulty, the random one first; a theme the
   *  stars have not opened is shown locked with the stars it wants. */
  private themeRow(): void {
    const row = document.getElementById('themeSeg');
    if (!row) return;
    const save = this.g.save, stars = this.stars(), on = pickedTheme(save.boardTheme, stars);
    row.innerHTML = ['', ...THEME_KEYS].map((k) => {
      const open = !k || themeOpen(k, stars);
      const pic = k ? figureSvg(THEME_FIG[k]!) : '<b>?</b>';
      const lock = open ? '' : `<i class="lk">★${themeAt(k)}</i>`;
      return `<button role="radio" data-th="${k}" aria-checked="${k === on}" class="${k === on ? 'on' : ''}"${open ? '' : ' disabled'}>${pic}${lock}</button>`;
    }).join('');
    for (const b of row.querySelectorAll<HTMLButtonElement>('button')) {
      const k = b.dataset.th ?? '';
      b.setAttribute('aria-label', !k ? T('th_any') : b.disabled ? T('th_locked', { t: T(`th_${k}`), n: themeAt(k) }) : T(`th_${k}`));
      b.addEventListener('click', () => {
        this.g.sound.unlock();
        this.g.sound.play('tap');
        save.boardTheme = k;
        this.g.persist();
        this.themeRow();
      });
    }
  }

  /** The quick match's seed: one whose map is the theme picked (the theme is the map's first draw,
   *  so a few seeds find it; the sim is only asked, never changed). Other matches keep theirs. */
  seed(m: MatchKind, draw: () => number): number {
    const want = m.kind === 'quick' ? pickedTheme(this.g.save.boardTheme, this.stars()) : '';
    let s = draw();
    for (let i = 0; want && i < SEED_TRIES && generateMap(s).themeKey !== want; i++) s = draw();
    return s;
  }

  /** After each tick (Game.simStep): the player's own troops, buildings and map events. */
  step(eng: Engine): void {
    const g = this.g;
    if (g.mode !== 'solo' && g.mode !== 'online') return;
    if (eng !== this.eng) {
      this.eng = eng;
      this.tally = freshCodex();
    }
    tallyEvents(eng.events, g.localTeam, this.tally);
  }

  /** A counted match's end (result.ts, before the save is written): its counts into the codex (the
   *  castle and its guard once a match), and what the stars have opened since they were last seen. */
  bank(): void {
    const save = this.g.save;
    const t = this.eng === this.g.eng ? this.tally : freshCodex();
    add(t.units, 'guard');
    add(t.builds, 'base');
    bank(save.codex, t);
    this.eng = null;
    this.tally = freshCodex();
    const stars = this.stars(), seen = save.starsSeen < 0 ? stars : save.starsSeen;
    this.fresh = newUnlocks(seen, stars);
    save.starsSeen = Math.max(seen, stars);
    this.refresh();
  }

  /** The results' news box (#resAch): a line for each thing the match's stars unlocked. */
  notice(box: HTMLElement): void {
    const fresh = this.fresh;
    this.fresh = [];
    if (!fresh.length) return;
    const pic = (u: Unlock) => (u.kind === 'banner' ? bannerSvg(u.key) : figureSvg(THEME_FIG[u.key]!));
    box.insertAdjacentHTML('beforeend', fresh.map((u) => `<div class="unl">${pic(u)}<span><i>${T('unlNew')}: </i><b></b></span></div>`).join(''));
    const names = box.querySelectorAll('.unl b');
    fresh.forEach((u, i) => {
      const b = names[names.length - fresh.length + i];
      if (b) b.textContent = u.kind === 'banner' ? T('cx_bannerN', { n: u.key + 1 }) : T('unlTheme', { t: T(`th_${u.key}`) });
    });
    box.classList.remove('hidden');
  }
}
