// Boot (after Potion Siege's app.ts): the language and the save, Pixi on a full-window canvas,
// the frame governor, the replay upload, the page's buttons and listeners, then the menu and the
// recordings (replayBar.ts).

import { Application } from 'pixi.js';
import { relayUrl } from '../net/netClient';
import type { Platform, TrackData } from '../platform/types';
import type { Replay } from '../sim/replay';
import { checkReplay, ReplayRun } from '../sim/replayRun';
import { atlas } from '../view/art';
import { patchGraphicsDestroy } from '../view/graphicsDestroy';
import { GpuWarm } from '../view/gpuWarm';
import { motion } from '../view/motion';
import { patchSpriteDestroy } from '../view/spriteDestroy';
import { canvasDensity, densityCap, halfAtlas, isApple, levelRange, QUALITY_MODES, type DeviceInfo } from '../view/quality';
import { QualityRuntime, gpuName } from '../view/qualityRuntime';
import { ArtGate, lateArt, lateReady } from './artGate';
import { CanvasView } from './canvasView';
import { $ } from './dom';
import { EarlyBeat } from './earlyBeat';
import { FrameGap } from './frameGap';
import { LoadMarks } from './loadMarks';
import { OpeningWatch } from './openingWatch';
import { PauseHint } from './pauseHint';
import { ReadySignal } from './readySignal';
import { GAME_VERSION } from '../shared/version';
import { META_LEVEL } from './meta/core/metaGate';
import { HomeLink } from './meta/home/HomeLink';
import { BoardScores } from './boardScores';
import { devSwitches, LOCAL_HOST } from './dev';
import { Game } from './game';
import { i18n, loadLang, setLang } from '../shared/i18n';
import { Loading, STAGES } from './loading';
import { Recordings } from './replayBar';
import { replayFromJson } from './replayFile';
import { ReplayUpload, replayUrl } from './replayUpload';
import { downloadRecord } from './replayStore';
import { faultReport } from '../shared/faultReport';
import { loadSave } from './save';
import { PageTelemetry } from './pageTelemetry';
import { PageWiring } from './pageWiring';
import { langFor, SettingsPanel } from './settings';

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
export async function boot(
  platform: Platform,
  loading = new Loading(platform),
  marks = new LoadMarks((name, data) => platform.track(name, data), GAME_VERSION),
): Promise<void> {
  console.info(`[hexfront] build ${__HF_BUILD__} on ${platform.name}`);
  loading.set(STAGES.code);
  const save = loadSave(platform.storage);
  // the language: ?lang= (checking a translation), else the one picked in the settings, else the platform's
  const asked = new URLSearchParams(location.search).get('lang');
  setLang(langFor(asked || save.lang, platform.languages()[0]));
  document.documentElement.lang = i18n.lang;
  motion.setPref(save.calm);

  patchGraphicsDestroy();
  patchSpriteDestroy();
  const app = new Application();
  const cap = densityCap(platform.name);
  const resolution = canvasDensity(window.devicePixelRatio, cap, window.innerWidth * window.innerHeight);
  const apple = isApple(navigator.userAgent, navigator.maxTouchPoints || 0, platform.name)
    ? { dpr: window.devicePixelRatio, host: platform.name, long: Math.max(screen.width, screen.height) }
    : null;
  atlas.setHalfArt(halfAtlas((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0, QUALITY_MODES[save.quality] ?? 'auto', apple));
  const dev = devSwitches(location.hostname, location.search);
  // the new home's chunk comes alongside the art, not after it
  if ((dev.meta ?? META_LEVEL) > 0) void HomeLink.fetch().catch(() => undefined);
  await Promise.all([
    app.init({ background: BACKGROUND, resizeTo: window, resolution, autoDensity: true, antialias: resolution < 2, preference: 'webgl' }),
    fontReady(),
    // a first visit goes on into the tutorial under the same screen: its troops' page fills the rest
    atlas.loadArt(loading.stretch(save.tutorialDone ? STAGES.art : STAGES.firstArt)),
    loadLang(),
  ]);
  marks.mark('art');
  app.canvas.id = 'game';
  document.body.prepend(app.canvas);
  app.ticker.minFPS = 1;

  const game = new Game(app, platform, save, dev);
  if (game.meta.home.on) await game.meta.home.ready();
  // stars won before the leaderboard existed count too (the platform keeps the best score)
  const scores = new BoardScores(save);
  platform.submitScore('stars', scores.stars);
  if (scores.daily) platform.submitScore('daily', scores.daily);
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
    // the results keep the battle's resolution: the board is still behind them, and going to full
    // density there cost a 50 ms frame as they came in and 120 MB of GPU memory on a phone (D195)
    () => game.state !== 'match' && game.state !== 'result',
    cap,
    () => game.result.holdsBoard(performance.now()),
    () => game.meta.home.asleep,
  );
  const perf = new PageTelemetry(game, () => quality.fps, () => quality.settings.name, () => [warm.lastAt, warm.lastPage] as const);
  quality.onFault = (err) => {
    perf.fault();
    game.fault.handle(err);
  };
  new PageWiring(game, platform, (tap) => new SettingsPanel(game, quality, devInfo, tap));
  // a late page goes up to the GPU while nothing is being played, not in the frame that first draws
  // it, and a match waits for its pages there (gpuWarm.ts, D345)
  const warm = new GpuWarm(app.renderer, undefined, (page, upload, settle) => game.tele.gpuWarm(page, upload, settle, perf.screen()));
  const gate = new ArtGate(game, loading, warm);
  // the page's start and first minute as the player had them (D347, D348)
  const view = new CanvasView(app.canvas);
  const track = (name: string, data: TrackData): void => platform.track(name, data);
  const seen = (): TrackData => ({ screen: perf.screen(), in_view: view.pct(), game_version: GAME_VERSION });
  const ready = new ReadySignal(platform, () => loading.covering, seen);
  const opening = new OpeningWatch(track, seen);
  const gap = new FrameGap(track, () => ({ ...seen(), cover: loading.covering, ready: ready.done }));
  const beat = new EarlyBeat(track, () => ({ ...seen(), cover: loading.covering }));
  const hint = new PauseHint(game, $('pauseHint'), track);
  atlas.onSource = (page, src) => warm.add(page, src);
  app.ticker.add((t) => {
    warm.frame(game.state !== 'match' || (game.paused && game.mode !== 'online'), () => ArtGate.fieldPages(game.eng));
    // a solo match fielding a troop whose page is still out waits under the loading screen (artGate.ts)
    if (!gate.holds()) game.frame(t);
    const now = performance.now();
    perf.frame(now);
    ready.frame();
    gap.frame();
    beat.frame();
    opening.frame(now, !loading.covering && !document.hidden);
    hint.frame();
  });
  game.toMenu();
  // a save the host answered with too late for the boot replaces the empty one this session began on
  platform.onLateSave?.(() => game.onLateSave());
  platform.onStoreFault?.((kind, detail) => {
    faultReport.report(kind, detail);
    if (faultReport.count('save_fail') + faultReport.count('store_held') === 1) game.hub.bus.emit('saveFail', {});
  });
  // what goes on under the start's screen without it going carries on its bar (loading.ts done)
  loading.done(() => {
    // a saved online match rejoins at once (the server forfeits a seat left empty for long), under
    // the loading screen while its art is still on the way
    game.online.resume();
    if (game.online.phase !== 'off' && !lateReady()) void gate.untilArt();
    // a first run goes straight into the tutorial, under the loading screen until its troops are in
    // (artGate.ts); not when an online match is being rejoined, nor when the page was opened to
    // watch a recording (replayBar.ts)
    if (game.online.phase === 'off' && !new URLSearchParams(location.search).has('replay')) game.firstRun();
  });
  marks.mark('ready');
  ready.arm();
  // behind the menu: the number glyphs (the menu's board shows a few prices), then the troops' pages
  void lateArt().finally(() => {
    game.meta.home.board.touch();
    game.hub.registry.get('skins').prepare();
  });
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
