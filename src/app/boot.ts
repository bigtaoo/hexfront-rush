// Boot (after Potion Siege's app.ts): the language and the save, Pixi on a full-window canvas,
// the frame governor, the replay upload, the page's buttons and listeners, then the menu and the
// recordings (replayBar.ts).

import { Application } from 'pixi.js';
import { relayUrl } from '../net/netClient';
import type { Platform } from '../platform/types';
import type { Replay } from '../sim/replay';
import { checkReplay, ReplayRun } from '../sim/replayRun';
import { atlas } from '../view/art';
import { digitsReady, loadDigits } from '../view/digits';
import { patchGraphicsDestroy } from '../view/graphicsDestroy';
import { motion } from '../view/motion';
import { patchSpriteDestroy } from '../view/spriteDestroy';
import { canvasDensity, densityCap, halfAtlas, levelRange, QUALITY_MODES, type DeviceInfo } from '../view/quality';
import { QualityRuntime, gpuName } from '../view/qualityRuntime';
import { enterFrames, play } from './anim';
import { CHAPTERS, dayNumber, SKIRMISH, STAGES_PER_CHAPTER } from './campaign';
import { allStars, updateMenu } from './campaignUi';
import { devSwitches, LOCAL_HOST } from './dev';
import { $, applyTexts, fitTools, openPanel, refit, scrollsUnder, updateMuteIcon, updateShare } from './dom';
import { installFocusTrap } from './panelKeys';
import { wirePause } from './pauseMenu';
import { menuPanel, openBrief, openCampaign, openHowTo } from './screens';
import { Game, WATCH_SPEEDS } from './game';
import { LANG, loadLang, setLang } from './i18n';
import { Loading, STAGES } from './loading';
import { Recordings } from './replayBar';
import { replayFromJson } from './replayFile';
import { privacyUrl, ReplayUpload, replayUrl } from './replayUpload';
import { downloadRecord } from './replayStore';
import { loadSave } from './save';
import { langFor, wireSettings } from './settings';
import { PageTelemetry } from './pageTelemetry';

const BACKGROUND = 0x0b1220;
/** The HUD font; the canvas texts wait this long for it at most. */
const FONT = '40px "Lilita One"';
const FONT_WAIT_MS = 2500;

declare global {
  interface Window {
    /** Console helpers: Hexfront.replay() is the last match as a JSON-safe replay,
     *  Hexfront.watch(r) shows one (a replay, a record or a shelf document), Hexfront.check(r)
     *  plays it headless against its hashes; recent()/record(id)/recording(true) are the kept
     *  recordings (recorder.ts), seek/step/select/pause drive the one watched (watchCtl.ts). */
    Hexfront?: unknown;
  }
}

function device(app: Application): DeviceInfo {
  const nav = navigator as Navigator & { deviceMemory?: number };
  let gpu = '';
  try {
    gpu = gpuName(app.renderer);
  } catch {
    /* no debug info: treated as an unknown GPU */
  }
  return {
    mobile: navigator.maxTouchPoints > 0 && /mobi|android|iphone|ipad/i.test(navigator.userAgent),
    cores: nav.hardwareConcurrency || 0,
    memoryGB: nav.deviceMemory || 0,
    gpu,
  };
}

async function fontReady(): Promise<void> {
  try {
    await Promise.race([document.fonts.load(FONT), new Promise((r) => setTimeout(r, FONT_WAIT_MS))]);
  } catch {
    /* a fallback font from the stack draws instead */
  }
}

/** The start. `loading` is the loading screen's bar, already moved along by a host that did work
 *  of its own first (main.playgama.ts). */
export async function boot(platform: Platform, loading = new Loading(platform)): Promise<void> {
  console.info(`[hexfront] build ${__HF_BUILD__} on ${platform.name}`);
  loading.set(STAGES.code);
  const save = loadSave(platform.storage);
  // the language: ?lang= (checking a translation), else the one picked in the settings, else the platform's
  const asked = new URLSearchParams(location.search).get('lang');
  setLang(langFor(asked || save.lang, platform.languages()[0]));
  document.documentElement.lang = LANG;
  motion.setPref(save.calm);

  patchGraphicsDestroy();
  patchSpriteDestroy();
  const app = new Application();
  const cap = densityCap(platform.name);
  const resolution = canvasDensity(window.devicePixelRatio, cap, window.innerWidth * window.innerHeight);
  atlas.setHalfArt(halfAtlas((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0, QUALITY_MODES[save.quality] ?? 'auto'));
  await Promise.all([
    app.init({ background: BACKGROUND, resizeTo: window, resolution, autoDensity: true, antialias: resolution < 2, preference: 'webgl' }),
    fontReady(),
    atlas.loadArt(loading.stretch(STAGES.art)),
    loadLang(),
  ]);
  app.canvas.id = 'game';
  document.body.prepend(app.canvas);
  app.ticker.minFPS = 1;

  const dev = devSwitches(location.hostname, location.search);
  const game = new Game(app, platform, save, dev);
  // stars won before the leaderboard existed count too (the platform keeps the best score)
  platform.submitScore('stars', allStars(save));
  if (save.dailyWins) platform.submitScore('daily', save.dailyWins);
  // a build sends to its relay (or VITE_REPLAY_URL); the dev server only with ?upload
  const upTo = replayUrl(relayUrl(), import.meta.env.VITE_REPLAY_URL);
  if (upTo && (!import.meta.env.DEV || dev.upload)) {
    game.uploads = new ReplayUpload(upTo, () => game.save.shareReplays, __HF_BUILD__, platform.name).listen(document, window);
  }
  const devInfo = device(app);
  const quality = new QualityRuntime(
    app,
    levelRange(QUALITY_MODES[save.quality] ?? 'auto', devInfo),
    () => game.state !== 'match' || game.paused,
    () => game.state !== 'match',
    cap,
  );
  const perf = new PageTelemetry(game, () => quality.fps);
  quality.onFault = (err) => {
    perf.fault();
    game.fault.handle(err);
  };
  app.ticker.add((t) => {
    game.frame(t);
    perf.frame(performance.now());
  });

  wire(game, platform, (tap) => wireSettings(game, quality, devInfo, tap));
  const untilArt = artGate(game, loading);
  game.toMenu();
  // a save the host answered with too late for the boot replaces the empty one this session began on
  platform.onLateSave?.(() => game.onLateSave());
  loading.done();
  // a saved online match rejoins at once (the server forfeits a seat left empty for long), under
  // the loading screen while its art is still on the way
  game.online.resume();
  if (game.online.phase !== 'off' && !lateReady()) void untilArt();
  // behind the menu: the number glyphs (the menu's board shows a few prices), then the troops' pages
  void lateArt();
  // every match is recorded; on a local host the replay bar, the list and ?replay= (replayBar.ts)
  const rec = new Recordings(game, LOCAL_HOST.test(location.hostname), import.meta.env.DEV);
  const parse = (x: unknown): Replay => {
    const r = replayFromJson(typeof x === 'string' ? (JSON.parse(x) as unknown) : x);
    if (!r) throw new Error('not a replay');
    return r;
  };
  window.Hexfront = {
    game,
    replay: () => game.lastReplay,
    watch: (x: unknown) => rec.watchJson(typeof x === 'string' ? (JSON.parse(x) as unknown) : x, 'Hexfront.watch'),
    check: (x: unknown) => checkReplay(parse(x)),
    runReplay: (r: Replay, untilTick?: number) => new ReplayRun(r, untilTick),
    /** The recordings kept in this browser, newest first; record(id) one of them in full. */
    recent: () => rec.store?.list(),
    record: (id: string) => rec.store?.get(id),
    /** The match being played (or the last one) as a record, saved as a file with `true`. */
    recording: (save?: boolean) => {
      const r = game.recorder.current();
      if (r && save) downloadRecord(r);
      return r;
    },
    /** Driving a replay being watched: seek(tick), step(n), select(unitId), pause(bool). */
    seek: (t: number) => rec.ctl.seek(t),
    step: (n = 1) => rec.ctl.step(n),
    select: (id: number) => rec.ctl.select(id),
    pause: (p = true) => rec.ctl.setPaused(p),
    ctl: rec.ctl,
  };
}

/** The number glyphs' share of the loading bar while both wait under it (their sheet is small). */
const DIGITS_SHARE = 0.06;

/** What comes in behind the menu, one after another: the number glyphs (digits.ts, small, and the
 *  menu's board already shows prices), then the troops' atlas pages; `progress` is 0..1 of both. */
const lateArt = (progress?: (f: number) => void): Promise<void> => {
  progress?.(digitsReady() ? DIGITS_SHARE : 0);
  return loadDigits().then(() => atlas.whenArt(progress && ((f) => progress(DIGITS_SHARE + (1 - DIGITS_SHARE) * f))));
};
const lateReady = (): boolean => digitsReady() && atlas.artReady();

/** No match before every atlas page and the number glyphs are in (art.ts: the troops' pages come in
 *  behind the menu). A solo match (every button and the results' "again" end in beginMatch) and the
 *  online lobby wait for it under the loading screen, its bar on the bytes still to come; almost
 *  always it is in long before a player gets that far, and nothing waits. A replay starts at once
 *  (its controls - replayBar.ts - drive it the moment watch() answers) and is only covered.
 *  Returns the cover itself: one loading screen until the art is in, however many ask for it. */
function artGate(g: Game, loading: Loading): () => Promise<void> {
  let cover: Promise<void> | null = null;
  const untilArt = (): Promise<void> =>
    (cover ??= (loading.cover(),
    lateArt((f) => loading.set(f))
      // a throw on the way (none is expected: a page or the glyphs that fail are given up, not
      // thrown) must not leave the cover up and every match waiting on it for good
      .catch((err: unknown) => console.warn('[hexfront] late art failed', err))
      .then(() => {
        loading.uncover();
        // a page or the glyphs given up are tried again on the next ask, under a cover of its own
        cover = null;
      })));
  let waiting: (() => void) | null = null;
  const gate =
    <A extends unknown[]>(fn: (...a: A) => unknown) =>
    (...a: A): void => {
      if (lateReady()) return void fn(...a);
      const first = !waiting;
      // the last way asked for is the one taken
      waiting = () => fn(...a);
      if (!first) return;
      void untilArt().then(() => {
        const go = waiting;
        waiting = null;
        go?.();
      });
    };
  const begin = g.beginMatch.bind(g);
  g.beginMatch = gate(begin);
  const watch = g.watch.bind(g);
  g.watch = (rep) => {
    const ok = watch(rep);
    if (ok && !lateReady()) void untilArt();
    return ok;
  };
  const online = g.online.open.bind(g.online);
  g.online.open = gate(online);
  return untilArt;
}

/** Page listeners and the HTML buttons. */
function wire(g: Game, platform: Platform, settings: (tap: () => void) => void): void {
  const S = g.sound;
  platform.onHostMute((m) => {
    g.hostMuted = m;
    S.applyMute();
  });
  platform.onHostPause((p) => g.setHostPaused(p));
  document.addEventListener('visibilitychange', () => {
    g.setHidden(document.hidden);
    if (document.hidden) platform.flush();
  });
  g.setHidden(document.hidden);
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
  wirePause(g, tap);
  settings(tap);
  installFocusTrap(openPanel);
  $('playBtn').addEventListener('click', () => g.startMatch());
  // the campaign, the quick match and the daily challenge (campaignUi.ts)
  const toMenuPanel = () => {
    tap();
    menuPanel(g);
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
      g.beginMatch({ kind: 'quick' });
    });
  }
  $('dailyBtn').addEventListener('click', () => {
    S.unlock();
    openBrief(g, { kind: 'daily', day: dayNumber(Date.now()) });
  });
  $('chPrev').addEventListener('click', () => {
    tap();
    openCampaign(g, Math.max(0, g.chapter - 1));
  });
  $('chNext').addEventListener('click', () => {
    tap();
    openCampaign(g, Math.min(CHAPTERS.length - 1, g.chapter + 1));
  });
  $('campBack').addEventListener('click', toMenuPanel);
  for (const [id, hard] of [['modeNormal', false], ['modeHard', true]] as const) {
    $(id).addEventListener('click', () => {
      tap();
      g.hardMode = hard;
      openCampaign(g, g.chapter);
    });
  }
  $('boardBtn').addEventListener('click', () => {
    tap();
    g.openBoard();
  });
  $('boardBack').addEventListener('click', () => {
    tap();
    openCampaign(g, g.chapter);
  });
  $('boostBtn').addEventListener('click', () => g.ads.watchForHeadStart());
  $('briefGo').addEventListener('click', () => {
    tap();
    // a rewarded ad may still be on its way: the match starts when it is over, with its gold
    g.ads.whenFree(() => g.beginMatch());
  });
  $('briefBack').addEventListener('click', () => {
    if (g.match.kind !== 'stage') return toMenuPanel();
    tap();
    openCampaign(g, g.chapter);
  });
  $('nextBtn').addEventListener('click', () => {
    tap();
    const m = g.match;
    if (m.kind !== 'stage') return;
    const id = m.id + 1;
    g.ads.afterAd(() => {
      g.toMenu();
      g.chapter = Math.floor(id / STAGES_PER_CHAPTER);
      openBrief(g, m.hard ? { kind: 'stage', id, hard: true } : { kind: 'stage', id });
    });
  });
  $('howBtn').addEventListener('click', () => {
    tap();
    openHowTo(g);
  });
  $('howtoOk').addEventListener('click', () => {
    S.play('tap');
    g.toMenu();
  });
  $('watchBtn').addEventListener('click', () => {
    tap();
    const r = g.replayToWatch();
    if (r) g.ads.afterAd(() => g.watch(r));
  });
  $('speedBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    tap();
    const i = WATCH_SPEEDS.indexOf(g.watchSpeed as (typeof WATCH_SPEEDS)[number]);
    g.setWatchSpeed(WATCH_SPEEDS[(i + 1) % WATCH_SPEEDS.length]!);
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
    g.ads.afterAd(() => g.again());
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
    g.save.muted = !g.save.muted;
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
