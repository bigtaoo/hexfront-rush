// The page's listeners and the HTML buttons, wired once at boot (`new PageWiring(...)`): the host's
// mute and pause, the tab hidden, the fits redone on a resize or once the font lands, the touches
// the page itself never takes, and every button on the menu and its panels (the pause's and the
// settings' have classes of their own: pauseMenu.ts, settings.ts).

import type { Platform } from '../platform/types';
import { enterFrames, play } from './anim';
import { CHAPTERS, dayNumber, SKIRMISH, STAGES_PER_CHAPTER } from './campaign';
import { playedOnce, updateMenu } from './campaignUi';
import { $, applyTexts, fitTools, openPanel, refit, scrollsUnder, updateMuteIcon, updateShare } from './dom';
import type { Game } from './game';
import { WATCH_SPEEDS } from './watchMode';
import { panelFocus } from './panelKeys';
import { PauseMenu } from './pauseMenu';
import { privacyUrl } from './replayUpload';
import { SoundSwitch } from './soundSwitch';

/** Page listeners and the HTML buttons. */
export class PageWiring {
  constructor(g: Game, platform: Platform, settings: (tap: () => void) => void) {
    const S = g.sound;
    g.hub.quota.adless = () => platform.adless?.() ?? false;
    platform.onHostMute((m) => {
      g.hostMuted = m;
      S.applyMute();
    });
    platform.onHostPause((p) => g.pause.setHostPaused(p));
    document.addEventListener('visibilitychange', () => {
      g.pause.setHidden(document.hidden);
      if (document.hidden) platform.flush();
      else g.otherTab.look();
    });
    // two windows side by side are both in sight: the one the player turns to
    window.addEventListener('focus', () => g.otherTab.look());
    g.pause.setHidden(document.hidden);
    S.preload();
    S.installUnlock();
    applyTexts(g.save);
    updateMuteIcon(g.save);
    // a panel's words are measured against the screen it is on, so a turned phone (or a resized
    // window) measures them again
    window.addEventListener('resize', () => refit(openPanel()));
    // and they are measured in the game's own font, which can land after the panel does: measured
    // against the fallback font the menu's tools row came out four pixels wider than the screen
    void document.fonts.ready.then(() => refit(openPanel()));

    g.controls.install(g.app.canvas);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('selectstart', (e) => {
      if (!(e.target instanceof HTMLElement && e.target.tagName === 'INPUT')) e.preventDefault();
    });
    // the page itself never moves under a finger; a box that scrolls (index.html .scroll) does
    document.addEventListener('touchmove', (e) => {
      if (!scrollsUnder(e.target)) e.preventDefault();
    }, { passive: false });

    const tap = () => {
      S.unlock();
      S.play('tap');
    };
    new PauseMenu(g, tap);
    settings(tap);
    panelFocus.trap(openPanel);
    $('playBtn').addEventListener('click', () => g.startMatch());
    // the campaign, the quick match and the daily challenge (campaignUi.ts)
    const toMenuPanel = () => {
      tap();
      g.screens.menu();
    };
    // The quick match asks for its difficulty on the way in: the button opens a tray with the four
    // levels and the one picked starts the match. The tray used to be a row of white segments
    // standing on the lobby at all times -- the loudest thing on the first screen, for a setting
    // that means nothing until a quick match is actually wanted.
    const quickTray = (open: boolean) => {
      $('quickPop').classList.toggle('hidden', !open);
      $('quickBtn').setAttribute('aria-expanded', String(open));
      if (!open) return;
      fitTools();
      // a fade only: the tray's place is its transform (tray.ts), which a rise would fight
      play($('quickPop'), enterFrames(true), 140);
    };
    $('quickBtn').addEventListener('click', () => {
      tap();
      quickTray($('quickPop').classList.contains('hidden'));
    });
    // a tray that pops up closes again on a tap anywhere else, as a pop-up does
    document.addEventListener('pointerdown', (e) => {
      const t = e.target as Element | null;
      if ($('quickPop').classList.contains('hidden') || t?.closest?.('#quickPop, #quickBtn')) return;
      quickTray(false);
    }, true);
    // one segment per level (it was one button that stepped through four levels, so the choice
    // could not be seen before it was made)
    for (const b of $('diffBtn').querySelectorAll<HTMLButtonElement>('button')) {
      b.addEventListener('click', () => {
        tap();
        g.save.skirmish = Math.min(SKIRMISH.length - 1, Number(b.dataset.d) || 0);
        g.persist();
        updateMenu(g.save, g.online.available());
        quickTray(false);
        g.launch.start({ kind: 'quick' });
      });
    }
    $('dailyBtn').addEventListener('click', () => {
      S.unlock();
      g.screens.brief({ kind: 'daily', day: dayNumber(Date.now()) });
    });
    $('chPrev').addEventListener('click', () => {
      tap();
      g.screens.campaign(Math.max(0, g.chapter - 1));
    });
    $('chNext').addEventListener('click', () => {
      tap();
      g.screens.campaign(Math.min(CHAPTERS.length - 1, g.chapter + 1));
    });
    $('campBack').addEventListener('click', toMenuPanel);
    for (const [id, hard] of [['modeNormal', false], ['modeHard', true], ['modeElite', null]] as const) {
      $(id).addEventListener('click', () => {
        tap();
        g.screens.elite.on = hard === null;
        if (hard !== null) g.hardMode = hard;
        g.screens.campaign(g.chapter);
      });
    }
    $('boardBtn').addEventListener('click', () => {
      tap();
      g.openBoard();
    });
    $('boardBack').addEventListener('click', () => {
      tap();
      g.screens.campaign(g.chapter);
    });
    $('boostBtn').addEventListener('click', () => g.ads.watchForHeadStart());
    $('briefGo').addEventListener('click', () => {
      tap();
      // a rewarded ad may still be on its way: the match starts when it is over, with its gold
      // an elite stage brings its rival
      g.ads.whenFree(() => (g.match.kind === 'elite' ? g.launch.meta(g.match, g.hub.registry.get('elite').rival(g.match.id)) : g.launch.start()));
    });
    $('briefBack').addEventListener('click', () => {
      // a stage goes back to the map of its chapter, one started from the new home back to the home
      if ((g.match.kind !== 'stage' && g.match.kind !== 'elite') || g.meta.home.briefed) return toMenuPanel();
      tap();
      g.screens.campaign(g.chapter);
    });
    $('nextBtn').addEventListener('click', () => {
      tap();
      const m = g.match;
      if (m.kind !== 'stage' && m.kind !== 'elite') return;
      const id = m.id + 1;
      g.ads.afterAd(() => {
        g.toMenu();
        // after the tutorial the new home shows how a troop is raised; its button goes on from there
        if (m.kind === 'stage' && m.id === 0 && g.meta.home.lesson) return;
        g.chapter = Math.floor(id / STAGES_PER_CHAPTER);
        g.screens.brief(m.kind === 'elite' ? { kind: 'elite', id } : m.hard ? { kind: 'stage', id, hard: true } : { kind: 'stage', id });
      });
    });
    $('howBtn').addEventListener('click', () => {
      tap();
      g.screens.howTo();
    });
    $('howtoOk').addEventListener('click', () => {
      S.play('tap');
      g.toMenu();
    });
    $('watchBtn').addEventListener('click', () => {
      tap();
      const r = g.watchMode.toWatch();
      // no ad on the way into a replay (D658)
      if (r) g.ads.whenFree(() => g.watch(r));
    });
    $('speedBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      tap();
      const i = WATCH_SPEEDS.indexOf(g.watchMode.speed as (typeof WATCH_SPEEDS)[number]);
      g.watchMode.setSpeed(WATCH_SPEEDS[(i + 1) % WATCH_SPEEDS.length]!);
    });
    $('share').classList.toggle('hidden', !g.uploads);
    const privacy = privacyUrl(g.uploads?.url);
    $('privacyLink').classList.toggle('hidden', !g.uploads || !privacy);
    if (privacy) $<HTMLAnchorElement>('privacyLink').href = privacy;
    $<HTMLInputElement>('shareIn').addEventListener('change', (e) => {
      g.save.shareReplays = (e.target as HTMLInputElement).checked;
      g.persist();
      updateShare(g.save);
    });
    $('againBtn').addEventListener('click', () => {
      tap();
      g.ads.afterAd(() => {
        const m = g.match;
        // after its replay too: the match before it is still the one that was played once
        if (!playedOnce(m) || g.mode === 'online') return g.again();
        g.toMenu();
        void g.meta.home.open(m.kind);
      });
    });
    // the loss screen's "watch an ad, retry with the head start" (no interstitial on top of it)
    $('retryBoost').addEventListener('click', () => g.ads.watchForRetry());
    $('menuBtn').addEventListener('click', () => {
      tap();
      g.ads.afterAd(() => g.toMenu());
    });
    $('muteBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      S.unlock();
      new SoundSwitch(() => g.save).toggleAll();
      updateMuteIcon(g.save);
      S.applyMute();
      g.persist();
    });

    const O = g.online;
    $('onlineBtn').addEventListener('click', () => O.open());
    $('createBtn').addEventListener('click', () => O.create());
    $('joinBtn').addEventListener('click', () => O.join());
    $('onlineBack').addEventListener('click', () => O.cancel());
    $('leaveBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (g.mode === 'watch') {
        tap();
        g.toMenu();
      } else O.leave();
    });
    const code = $<HTMLInputElement>('codeIn');
    code.addEventListener('input', () => {
      code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    });
  }
}
