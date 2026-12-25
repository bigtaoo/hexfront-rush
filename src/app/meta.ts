// The long game outside the matches (D242–D244): the unit codex's counts, the cosmetics the
// campaign's stars unlock, and the lobby's title drawn from the board's own toys. Game owns one;
// it reads the engine's events after each tick (MatchLoop.simStep) and the results bank them
// (result.ts), so nothing here touches the sim or the board's drawing. The match's own counts
// are kept apart until the match is counted: a match left halfway (or watched as a replay, or the
// lobby's demo) puts nothing in the codex. Since D301–D305 the codex's counts are also mastery
// tiers (mastery.ts), which unlock titles and banner colours (masteryRewards.ts) and pick the troop
// beside the logo; the match's healing and ram razes are counted here too, for two achievements.

import type { Engine } from '../sim/engine';
import type { SimEvent } from '../sim/types';
import { generateMap, THEME_KEYS } from '../sim/map';
import { bannerSvg } from './bannerArt';
import { allStars, type MatchKind } from './campaignUi';
import { CodexPanel } from './codexPanel';
import { $, updateRecord } from './dom';
import { figureSvg, fillFigures } from './atlasFigure';
import { featEvents, freshFeats, type Feats } from './feats';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { masteryTotal, tierUps, topUnit, type TierUp } from './mastery';
import { newMasteryRewards, shownPaint, type MasteryReward } from './masteryRewards';
import { HomeLink } from './meta/home/HomeLink';
import { bank, copyCodex, freshCodex, type Codex } from './metaSave';
import { codexEntries } from './codex';
import { THEME_FIG, newUnlocks, pickedTheme, shownBanner, themeAt, themeOpen, type Unlock } from './unlocks';

/** How many seeds the quick match tries for the theme picked (three themes: about three tries). */
const SEED_TRIES = 64;
/** At most this many tier-ups get a line of their own in the results (the rest: "+n more"). */
const UP_LINES = 3;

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
  private feat: Feats = freshFeats();
  /** What the last counted match unlocked, for its results (notice): the stars' unlocks, the
   *  mastery's, and the tiers it raised to 2 or 3 (a tier 1 is the entry lit, news enough). */
  private fresh: Unlock[] = [];
  private freshM: MasteryReward[] = [];
  private ups: TierUp[] = [];
  private readonly panel: CodexPanel;
  /** The new home, where the long game's screens are on (meta/home/HomeLink.ts); idle otherwise. */
  readonly home: HomeLink;

  constructor(private readonly g: Game) {
    this.panel = new CodexPanel(g, () => this.refresh());
    this.home = new HomeLink(g);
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
    this.home.wire();
  }

  /** The lobby's title: the guard and the ogre were painted pictures beside the logo, in another
   *  hand than the toys on the board; now they are the board's own toys (atlasFigure.ts). The left
   *  one is the player's most mastered troop once one has reached tier 2 (D303), else the guard. */
  private title(): void {
    const t = document.querySelector('#menu .title');
    if (!t) return;
    const top = topUnit(this.g.save.codex);
    for (const [cls, frame] of [['l', top ? `${top}_blue` : 'guard_blue'], ['r', 'ogre_red']] as const) {
      const old = t.querySelector(`.${cls}`);
      if (!old || old.getAttribute('data-frame') === frame) continue;
      const svg = figureSvg(frame, cls);
      if (svg) old.outerHTML = svg.replace('<svg ', `<svg data-frame="${frame}" `);
    }
    fillFigures(t);
  }

  /** The lobby's banner (on the codex's button) and the tray's theme row, from the save. */
  refresh(): void {
    const save = this.g.save;
    const icon = document.getElementById('codexIcon');
    if (icon) icon.innerHTML = bannerSvg(shownBanner(save.banner, this.stars()), '', shownPaint(save.paint, masteryTotal(save.codex).tiers));
    this.themeRow();
    this.title();
    if (document.getElementById('record')) updateRecord(save);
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

  /** After each tick (MatchLoop.simStep): the player's own troops, buildings and map events. */
  step(eng: Engine): void {
    const g = this.g;
    if (g.mode !== 'solo' && g.mode !== 'online') return;
    if (eng !== this.eng) {
      this.eng = eng;
      this.tally = freshCodex();
      this.feat = freshFeats();
    }
    tallyEvents(eng.events, g.localTeam, this.tally);
    featEvents(eng.events, g.localTeam, this.feat);
  }

  /** This match's healing and ram razes so far (result.ts, for the achievements, before bank). */
  feats(): Feats {
    return this.eng === this.g.eng ? { ...this.feat } : freshFeats();
  }

  /** A counted match's end (result.ts, before the save is written): its counts into the codex (the
   *  castle and its guard once a match), and what the stars have opened since they were last seen. */
  bank(): void {
    const save = this.g.save;
    const t = this.eng === this.g.eng ? this.tally : freshCodex();
    add(t.units, 'guard');
    add(t.builds, 'base');
    const before = copyCodex(save.codex);
    bank(save.codex, t);
    this.eng = null;
    this.tally = freshCodex();
    this.feat = freshFeats();
    const stars = this.stars(), seen = save.starsSeen < 0 ? stars : save.starsSeen;
    this.fresh = newUnlocks(seen, stars);
    save.starsSeen = Math.max(seen, stars);
    // the mastery's news is read off the codex before and after, so it needs nothing kept: an old
    // save's tiers, already earned when it first loads, never come up as news (D305)
    const ups = tierUps(before, save.codex);
    const was = masteryTotal(before).tiers, now = masteryTotal(save.codex);
    this.freshM = newMasteryRewards(was, now.tiers);
    this.ups = ups.filter((u) => u.tier >= 2);
    this.report(ups, now.tiers);
    this.refresh();
  }

  /** The progress events (D306): one mastery_up for the match's tier-ups, one reward_unlock for
   *  each thing unlocked; the match is still open, so they count against its budget. */
  private report(ups: TierUp[], tiers: number): void {
    const tele = this.g.tele;
    if (ups.length) {
      const top = ups.reduce((a, u) => (u.tier > a.tier ? u : a), ups[0]!);
      tele.progress('mastery_up', { ups: ups.length, to2: ups.filter((u) => u.tier === 2).length, to3: ups.filter((u) => u.tier === 3).length, tiers, top: top.key, top_tier: top.tier });
    }
    for (const u of this.fresh) tele.progress('reward_unlock', { kind: u.kind, key: String(u.key), via: 'stars', at: u.at });
    for (const u of this.freshM) tele.progress('reward_unlock', { kind: u.kind, key: String(u.key), via: 'mastery', at: u.at });
  }

  /** The results' news box (#resAch): a line for each thing the match unlocked (by its stars or
   *  the codex's mastery), then the entries it raised to tier 2 or 3, a few at most. */
  notice(box: HTMLElement): void {
    const save = this.g.save, banner = shownBanner(save.banner, this.stars());
    const lines: { pic: string; head: string; name: string }[] = [];
    for (const u of this.fresh) {
      lines.push(u.kind === 'banner'
        ? { pic: bannerSvg(u.key), head: T('unlNew'), name: T('cx_bannerN', { n: u.key + 1 }) }
        : { pic: figureSvg(THEME_FIG[u.key]!), head: T('unlNew'), name: T('unlTheme', { t: T(`th_${u.key}`) }) });
    }
    for (const u of this.freshM) {
      lines.push(u.kind === 'paint'
        ? { pic: bannerSvg(banner, '', u.key), head: T('unlNew'), name: T('cx_paintN', { n: u.key }) }
        : { pic: bannerSvg(banner), head: T('unlNew'), name: T('unlTitle', { t: T(`ttl_${u.key}`) }) });
    }
    const ups = this.ups;
    for (const u of ups.slice(0, UP_LINES)) {
      const e = codexEntries(u.page).find((x) => x.key === u.key);
      if (e) lines.push({ pic: figureSvg(e.frame), head: T('mxUp'), name: T('mxTier', { t: T(e.name), n: u.tier }) });
    }
    if (ups.length > UP_LINES) lines.push({ pic: '', head: T('mxUp'), name: T('mxMore', { n: ups.length - UP_LINES }) });
    this.fresh = [];
    this.freshM = [];
    this.ups = [];
    if (!lines.length) return;
    box.insertAdjacentHTML('beforeend', lines.map((l) => `<div class="unl">${l.pic}<span><i>${l.head}: </i><b></b></span></div>`).join(''));
    const names = box.querySelectorAll('.unl b');
    lines.forEach((l, i) => {
      const b = names[names.length - lines.length + i];
      if (b) b.textContent = l.name;
    });
    fillFigures(box);
    box.classList.remove('hidden');
  }
}
