// The game: the screens' flow (menu, how-to, match, results) and the fixed-step loop. The pause
// (the player's own in a solo match, pauseMenu.ts, and the page's, the host's and an ad's) is
// pauseState.ts, the short clocks (the demo's hold, the refused-buy slip, the wait for the results)
// matchTimers.ts, a replay on screen watchMode.ts.
//
// The loop: the sim advances in fixed 30 Hz ticks from an accumulator (StepLoop); each tick takes
// that tick's commands from an input source (LocalInput offline, NetInput online) and stops when
// the source has none yet. The renderer draws between the last two ticks (alpha). Player input
// never touches the sim directly: it goes through an InputCollector into commands.
//
// The player has no avatar. Their one move is tapping a card (an offer next to their ground) to
// flip it; dragging, the mouse wheel, the arrow keys and the overview only move the camera.
//
// Replays: every match records checkpoint hashes as it goes (Engine.recordChecks); its end leaves
// lastReplay, every match is kept on this machine (recorder.ts), a solo match goes to the relay's
// collector too (replayUpload.ts), and watch() shows any replay again with a ReplayInput in place
// of the player (watchMode.ts; watchCtl.ts adds pause, step, seek and the debug overlay on a local host).

import type { Application, Ticker } from 'pixi.js';
import type { Platform } from '../platform/types';
import { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { InputCollector, type Cmd, type InputSource, type PackedCmd } from '../sim/input';
import { LocalInput } from '../sim/localInput';
import type { Replay } from '../sim/replay';
import { PHASE_END, PHASE_INTRO, PHASE_PLAY, TEAM_BLUE } from '../sim/rules';
import type { ConfigInput } from '../sim/setup';
import type { MatchResult } from '../sim/types';
import type { DrawUi } from '../view/frame';
import type { Status } from '../view/hud';
import { hudIntro } from '../view/introSeen';
import { Renderer } from '../view/renderer';
import { LAND_CUE, Sound } from './audio';
import type { Board } from '../platform/types';
import { dayNumber } from './campaign';
import { BoardScores } from './boardScores';
import { chapterOfNext, goalTrack, leavingLoses, stageOf, type MatchKind } from './campaignUi';
import { Controls } from './controls';
import type { DevSwitches } from './dev';
import { $, show, updateMuteIcon, type Panel } from './dom';
import { IntroFlag } from './introFlag';
import { Meta } from './meta';
import { RatingBoard } from './meta/arena/RatingBoard';
import { MetaDev } from './meta/core/metaDev';
import { MetaHub } from './meta/core/metaHub';
import { MenuBoard } from './menuBoard';
import { Ads } from './ads';
import { MatchEvents, type Fx } from './events';
import { FaultGuard } from './faultGuard';
import { Hints } from './hints';
import { T } from '../shared/i18n';
import { MatchStats } from './matchStats';
import { LuckModel } from './luckModel';
import { JUMP_BACKLOG, Online } from './online';
import { MatchLaunch } from './matchLaunch';
import { MatchTimers } from './matchTimers';
import { matchLabel, Recorder } from './recorder';
import { PauseState } from './pauseState';
import type { ReplayUpload } from './replayUpload';
import { ResultPanel } from './result';
import { Screens } from './screens';
import { bossBanner, isBoss } from './rival';
import { OtherTab } from './otherTab';
import { loadSave, metaReadOnly, persist, SAVE_KEY, type Save } from './save';
import { StepLoop } from './stepLoop';
import { simPace } from './tickLoop';
import { AudioTiming } from './audioTiming';
import { levelTag, matchFacts, matchSecs, matchStars, Telemetry } from './telemetry';
import { Tutorial, TUTORIAL_HOLD } from './tutorial';
import { WatchMode } from './watchMode';

export type AppState = 'boot' | 'menu' | 'howto' | 'online' | 'campaign' | 'brief' | 'match' | 'result';
/** solo: against the AI; online: 1v1 through the relay; demo: the AI match behind the menu;
 *  watch: a replay played again. */
export type Mode = 'solo' | 'online' | 'demo' | 'watch';
/** An input source that logs what it fed the engine, for the replay. */
export type LoggedSource = InputSource & { readonly log: PackedCmd[] };

/** Online state checkpoint interval, ticks. */
const HASH_EVERY = TICK_RATE;

const randomSeed = (): number => (Math.random() * 1e9) | 0;

export class Game {
  readonly renderer: Renderer;
  readonly sound: Sound;
  readonly online: Online;
  readonly controls: Controls;
  readonly loop = new StepLoop();
  readonly ui: DrawUi & { goldFlash: number } = { goldFlash: 0, demo: false };
  /** A frame threw: reported, whatever ran ended, the menu afresh (faultGuard.ts). */
  readonly fault: FaultGuard;
  /** The menu's panels: menu, how-to, campaign map, leaderboard, stage brief (screens.ts). */
  readonly screens = new Screens(this);
  /** The results panel (result.ts). */
  readonly result = new ResultPanel(this);
  /** The menu's leaderboard button and its backdrop (menuBoard.ts), wired in the constructor. */
  readonly menuBoard = new MenuBoard(this);
  /** The first match's HUD labels, seen once ever: kept in the save (introFlag.ts). */
  private readonly introFlag: IntroFlag;

  eng!: Engine;
  state: AppState = 'boot';
  mode: Mode = 'demo';
  localTeam = TEAM_BLUE;
  /** The local source offline (it logs the commands for the replay), null online. */
  input: LocalInput | null = null;
  source: LoggedSource = new LocalInput();
  collector = new InputCollector(TEAM_BLUE);
  tut: Tutorial | null = null;
  lastReplay: Replay | null = null;
  /** Every match played, kept on this machine (boot() gives it its sinks). */
  readonly recorder = new Recorder(typeof __HF_BUILD__ === 'string' ? __HF_BUILD__ : 'test');
  /** Where solo replays go; null when they go nowhere (no relay, dev without ?upload). */
  uploads: ReplayUpload | null = null;
  /** The replay being watched, and how fast (watchMode.ts). */
  readonly watchMode = new WatchMode(this);
  /** Called after every sim tick (watchCtl.ts keeps a replay's seek points and stuck troops). */
  onTick: ((eng: Engine) => void) | null = null;
  /** The match being played (or the last one): a campaign stage, a quick match or the daily one. */
  match: MatchKind = { kind: 'quick' };
  /** The chapter the campaign panel shows, and on which campaign (Normal or Hard). */
  chapter = 0;
  hardMode = false;
  /** Both sides' match stats, for the results (and the chests toward the second star). */
  readonly stats = new MatchStats();
  readonly meta = new Meta(this);
  readonly hints = new Hints();
  /** The leaderboard the board panel shows. */
  board: Board = 'stars';
  /** The leaderboard was opened from the menu (its back button goes there, menuBoard.ts). */
  boardFromMenu = false;
  /** The funnel events (telemetry.ts). */
  readonly tele = new Telemetry((name, data) => this.platform.track(name, data));

  /** The pause: the player's own, the page's, the host's, an ad's (pauseState.ts). */
  readonly pause = new PauseState(this);
  /** The demo's hold, the refused-buy slip, the wait for the results (matchTimers.ts). */
  readonly timers = new MatchTimers(this);
  /** The ads and the head start they pay for (ads.ts). */
  readonly ads = new Ads(this);
  /** Setting a match out once the panels' fade has its first frame (matchLaunch.ts, D197). */
  readonly launch = new MatchLaunch(this);
  readonly matchEvents = new MatchEvents(this);
  /** The meta game: units, buildings, tasks, the shop (meta/core/metaHub.ts); nothing at META_LEVEL 0. */
  readonly hub: MetaHub;
  hostMuted = false;
  /** The status line while a replay plays, and the clock the renderer is drawn on: one each, kept,
   *  so a frame makes no new objects for them. */
  private readonly watchLine: Status = { text: '' };
  private readonly clock = { pace: 1, paused: false };

  constructor(
    readonly app: Application,
    readonly platform: Platform,
    readonly save: Save,
    readonly dev: DevSwitches,
  ) {
    this.hub = new MetaHub({
      save: () => this.save, persist: () => this.persist(), track: (name, data) => this.tele.metaEvent(name, data),
      level: dev.meta, payments: platform.payments ?? null, settled: () => (platform.saveSettled?.() ?? true) && !metaReadOnly(platform.storage),
      adsPlay: () => platform.rewardedReady(), waiting: () => this.otherTab.waiting, claim: () => this.otherTab.claim(),
    });
    this.hub.registry.get('arena').board = new RatingBoard(platform, this.hub);
    this.renderer = new Renderer(app);
    this.sound = new Sound({
      sfxOff: () => this.save.muted || this.hostMuted,
      musicOff: () => this.save.musicOff || this.hostMuted,
      // squared: the slider's middle sounds like half as loud
      sfxVol: () => (this.save.sfxVol / 100) ** 2,
      musicVol: () => (this.save.musicVol / 100) ** 2,
      paused: () => this.pause.sysPaused(),
    }, undefined, new AudioTiming((d) => this.tele.audioOpen(d)));
    // the spawn cue waits for the piece to touch the board (see Renderer.onLand); the menu's demo
    // is silent, as it is for every other cue
    this.renderer.onLand = (team, unit) => {
      if (team === this.localTeam && this.mode !== 'demo') this.sound.play(LAND_CUE[unit] ?? 'spawn');
    };
    this.online = new Online(this);
    this.controls = new Controls(this);
    this.menuBoard.wire();
    this.meta.wire();
    this.introFlag = new IntroFlag(hudIntro, this.save, () => this.persist());
    this.introFlag.wire();
    this.fault = new FaultGuard(() => {
      // the game's own fault costs the player no match that counts
      this.hub.registry.get('arena').void();
      this.hub.registry.get('exped').void();
      this.tele.quit('fault');
      this.toMenu();
    });
    this.hub.start();
    if (dev.meta) new MetaDev(this.hub).attach();
  }

  persist(): void {
    if (this.otherTab.behind) return;
    persist(this.platform.storage, this.save);
  }

  show(panel: Panel | null): void {
    // the board's way back to the menu holds only while the board is up: any other screen ends it
    if (panel !== 'board') this.boardFromMenu = false;
    if (panel !== 'result') this.result.leave();
    if (panel === 'pause') $('pRestart').classList.toggle('hidden', leavingLoses(this.match));
    show(panel, this.mode === 'online' || this.mode === 'watch', this.mode === 'watch', this.mode === 'solo' && this.state === 'match' && this.eng?.phase !== PHASE_END);
    this.meta.home.shown(panel);
  }

  /** Start a fresh engine and point the view and the input at it. */
  setupEngine(config: ConfigInput, local: number, source: LoggedSource): void {
    this.eng = new Engine(config);
    this.localTeam = local;
    this.source = source;
    this.input = source instanceof LocalInput ? source : null;
    this.collector = new InputCollector(local);
    this.loop.reset();
    this.timers.reset();
    this.stats.reset(this.eng);
    this.hints.reset();
    this.pause.drop();
    this.controls.clear();
    this.renderer.reset();
    this.hub.registry.get('skins').board(this.mode, local);
    this.renderer.setView(this.eng, local);
  }

  /** A fresh AI-vs-AI match behind the menu (matchTimers.ts starts the next when one is over). */
  newDemo(): void {
    this.setupEngine(this.meta.home.scene() ?? { seed: randomSeed(), aiBlue: true, aiRed: true }, TEAM_BLUE, new LocalInput());
  }

  /** Some pause is on (pauseState.ts). */
  get paused(): boolean {
    return this.pause.paused;
  }

  /** Confirmed frames waiting to be stepped (always 0 offline). */
  backlog(): number {
    return this.source.backlog(this.eng.tick);
  }

  // ---------------- flow ----------------
  /** The host's save answered after this session had started on an empty one (the platform's
   *  storage: playgama/bridgeStore.ts). Nothing this session does can be kept while it waits, so
   *  it takes the session's place on the way back to the menu: at once, unless a match, its
   *  result or the online lobby is on, which keep it until they end. */
  private lateSave = false;
  onLateSave(): void {
    this.lateSave = true;
    // the tutorial the first run went into by itself (firstRun) was asked for by the empty save: a
    // save the host kept is a player who has been here, and goes to their menu now
    const auto = this.state === 'match' && this.mode === 'solo' && this.tut !== null;
    if (auto || (this.state !== 'match' && this.state !== 'result' && this.state !== 'online' && this.state !== 'boot')) this.toMenu();
  }
  private takeLateSave(): void {
    this.lateSave = false;
    if (this.platform.adoptLateSave?.()) this.readSave();
  }
  /** What another tab of the player went on with takes the place of this one's, on any screen but a
   *  match and the way to one online: the map and the results hold nothing that is not written. */
  readonly otherTab = new OtherTab({
    rev: () => this.save.rev, stored: () => this.platform.stored(SAVE_KEY), hidden: () => document.hidden,
    free: () => this.state !== 'match' && this.state !== 'online' && this.state !== 'boot',
    done: () => void (this.state === 'menu' && this.hub.look()),
    take: (text) => {
      this.platform.storage.setItem(SAVE_KEY, text);
      this.readSave();
      this.toMenu();
    },
  });
  /** The stored save read in place of the session's: the same object, so every holder of g.save sees it. */
  private readSave(): void {
    Object.assign(this.save, loadSave(this.platform.storage));
    this.hub.reopen();
    // the labels' flag was read from the save the session began on
    this.introFlag.wire();
    updateMuteIcon(this.save);
    const scores = new BoardScores(this.save);
    this.platform.submitScore('stars', scores.stars);
    if (scores.daily) this.platform.submitScore('daily', scores.daily);
  }

  /** A solo match left from the pause menu before its end (Menu, Restart): it counts as a loss for
   *  the player's luck (luckModel.ts quit, D169). A fault sending the game to the menu does not. */
  leaveSolo(): void {
    if (this.mode !== 'solo' || this.state !== 'match' || this.eng.result) return;
    // the seconds the player sat in it, the tutorial's opening hold included (the tutorial plays
    // without luck, so today this only matters if a hold ever comes to a match that has it)
    const secs = Math.floor(this.eng.playedTicks() / TICK_RATE);
    if (LuckModel.quit(this.save, this.eng.fortune.luckOf(TEAM_BLUE), secs, dayNumber(Date.now()))) this.persist();
    // a match that counts is lost now, not when somebody next asks
    this.hub.registry.get('arena').leave();
    this.hub.registry.get('exped').abandon();
  }

  toMenu(): void {
    if (this.lateSave) this.takeLateSave();
    // a solo match left before its end goes as quit
    this.tele.quit();
    this.uploads?.end();
    this.recorder.end();
    this.platform.gameplayStop();
    this.online.stop();
    this.watchMode.rep = null;
    this.state = 'menu';
    this.mode = 'demo';
    this.tut = null;
    // the menu shows a live AI-vs-AI match behind the panel
    this.newDemo();
    this.menuPanel();
    this.sound.music('lobby');
  }

  /** The menu's panel (screens.ts); menuBoard.ts comes back to it from the menu's leaderboard. */
  menuPanel(): void {
    this.otherTab.settle();
    this.hub.look();
    this.screens.menu();
  }

  /** The menu's main button: the first time straight into the first stage (the tutorial: its
   *  pointing hand teaches by doing; the how-to stays on the menu), after that the campaign's
   *  chapter map. */
  startMatch(): void {
    this.sound.unlock();
    this.sound.play('tap');
    if (!this.save.tutorialDone) return this.beginMatch({ kind: 'stage', id: 0 });
    this.screens.campaign(chapterOfNext(this.save));
  }

  /** The page's first moment (boot.ts): someone who has not played the tutorial yet is put in it
   *  at once, with no menu in between to read and no Play to find first (D183). The menu is still
   *  there under it, and is where the tutorial ends. */
  firstRun(): void {
    if (this.save.tutorialDone || this.state !== 'menu' || this.dev.autoplay) return;
    this.beginMatch({ kind: 'stage', id: 0 });
  }

  /** A leaderboard (screens.ts), the one last shown unless told. */
  openBoard(board: Board = this.board): void {
    this.screens.board(board);
  }

  beginMatch(m: MatchKind = this.match): void {
    this.tele.quit('restart'); // before the new engine: the ground it says is the match left
    this.mode = 'solo';
    this.match = m;
    this.watchMode.rep = null;
    this.state = 'match';
    // the tutorial is the first stage, on its own map (TUTORIAL_SEED: the card layout comes from the seed)
    const tutorial = !this.save.tutorialDone && !this.dev.autoplay && m.kind === 'stage' && m.id === 0;
    const config = this.launch.config(m, this.meta.seed(m, randomSeed), tutorial);
    if (this.dev.seed !== null) config.seed = this.dev.seed;
    // whether the head start goes into this match, for its match_end (asked before it is used up)
    const headStart = this.ads.headStart.readyFor(m);
    this.ads.headStart.apply(m, config);
    // the tutorial's rival stands still while the player learns the first two cards (tutorial.ts)
    if (tutorial) config.hold = TUTORIAL_HOLD;
    const input = new LocalInput();
    this.setupEngine({ ...config, aiBlue: this.dev.autoplay, blue: { ...config.blue, luck: this.dev.autoplay ? -1 : config.blue?.luck } }, TEAM_BLUE, input);
    this.show(null);
    if (!this.dev.autoplay) this.uploads?.start(this.eng, input.log, TEAM_BLUE);
    this.recorder.start(this.eng, input.log, { mode: 'solo', label: matchLabel(m), team: TEAM_BLUE });
    this.tut = tutorial ? new Tutorial(this) : null;
    // a boss opens with its banner and its own music (rival.ts)
    this.sound.music(isBoss(m) ? 'boss' : 'battle');
    if (isBoss(m)) this.renderer.banner(...bossBanner(stageOf(m)!));
    // the funnel counts seconds since the fight started (with the opening hold, which the match's
    // clock skips: Engine.playedTicks); the par star counts the clock, as the results show it
    const eng = this.eng;
    const played = (): number => Math.floor(eng.playedTicks() / TICK_RATE);
    const facts = { ...matchFacts(m, this.save, config, headStart), ...this.hub.facts() };
    const held = eng.config.hold ? (): number => Math.floor(eng.held / TICK_RATE) : undefined;
    this.platform.level('level_started', this.tele.start(levelTag(m, tutorial), played, facts, matchStars(m, this.stats, TEAM_BLUE, matchSecs(eng)), held));
    this.platform.gameplayStart();
  }

  /** Shows a replay from its start (the results' "watch replay", Hexfront.watch on the console);
   *  false when this engine cannot play it (watchMode.ts). A method of Game's: artGate.ts wraps it. */
  watch(rep: Replay): boolean {
    return this.watchMode.start(rep);
  }

  /** The results panel; `res` null for a replay cut short (result.ts). */
  showResult(res: MatchResult | null): void {
    this.result.show(res);
    this.hub.tally.over(this, res);
  }

  /** The results panel's "play again": the same match again (a solo one after a replay). */
  again(): void {
    if (this.mode === 'online') {
      this.toMenu();
      this.online.open();
    } else this.launch.start();
  }

  // ---------------- what input may do ----------------
  /** Flipping a card: only while the match is being played. */
  canSteer(): boolean {
    return this.state === 'match' && this.mode !== 'watch' && this.eng.phase === PHASE_PLAY && (!this.paused || this.mode === 'online');
  }
  /** Moving the camera: also after the end, to look over the field. */
  canLook(): boolean {
    return this.state === 'match' && this.eng.phase !== PHASE_INTRO && (!this.paused || this.mode === 'online');
  }

  // ---------------- the fixed-step loop ----------------
  /** One sim tick with its bookkeeping (watchCtl.ts runs it too, to seek a replay). */
  simStep(cmds: Cmd[], fx: Fx): void {
    const eng = this.eng;
    eng.step(cmds);
    eng.recordChecks();
    this.stats.step(eng, this.localTeam);
    this.meta.step(eng);
    this.hub.tally.step(this);
    this.matchEvents.handle(eng, fx);
    this.onTick?.(eng);
    if (this.mode === 'online' && eng.tick % HASH_EVERY === 0) this.online.sendHash(eng);
  }

  /** Before the frame's ticks: online, sends the player's input and, when the relay has run far
   *  ahead (a tab back from the background), jumps to near its front without drawing. Returns the
   *  confirmed frames still waiting: the frame's one reading of the backlog. */
  private catchUp(): number {
    if (this.mode !== 'online') return this.backlog();
    this.online.sendInput();
    const back = this.backlog();
    if (back <= JUMP_BACKLOG) return back;
    const until = this.eng.tick + back - 6;
    while (this.eng.tick < until) {
      const c = this.source.take(this.eng.tick);
      if (!c) break;
      this.simStep(c, 'none');
    }
    this.loop.reset();
    this.renderer.reset();
    return this.backlog();
  }

  /** Advance the sim by real time dt (seconds) at `pace` (tickLoop.ts simPace). Returns the
   *  interpolation alpha. */
  private advance(dt: number, pace: number): number {
    const fx: Fx = this.mode === 'demo' ? 'visual' : 'full';
    return this.loop.run(dt * TICK_RATE * pace, () => {
      this.input?.push(this.collector.drain());
      const cmds = this.source.take(this.eng.tick);
      // a stall: the relay has not confirmed this frame yet
      if (!cmds) return false;
      this.simStep(cmds, fx);
      return true;
    });
  }

  /** One display frame (app.ticker). */
  frame(ticker: Ticker): void {
    const ms = Math.max(0, ticker.deltaMS);
    const dt = Math.min(0.05, ms / 1000);
    const realDt = Math.min(1, ms / 1000);
    // the new home's board, once drawn, stands still: only the sound goes on
    if (this.meta.home.asleep) return this.sound.update(realDt);
    const online = this.mode === 'online';
    const match = this.state === 'match';
    const active = match || this.state === 'result' || this.mode === 'demo';
    // online the sim cannot pause: the rival keeps playing, so it always follows the relay
    const run = active && (online || !this.paused) && !this.meta.home.still;
    let alpha = 1;
    let pace = 1;
    if (run) {
      this.timers.demo(dt);
      pace = simPace(this.mode, this.watchMode.speed, this.dev.speed, this.catchUp());
      alpha = this.advance(online ? realDt : dt, pace);
      this.tut?.update(dt, pace);
      this.hints.update(this, dt);
      this.timers.update(dt, pace);
      this.watchMode.update();
    }
    this.ui.demo = this.mode === 'demo';
    this.ui.look = this.canLook();
    this.ui.covered = this.paused || !match;
    if (online && match) this.renderer.status = this.online.statusLine();
    else if (this.mode === 'watch' && match) {
      this.watchLine.text = T('watching');
      this.renderer.status = this.watchLine;
    } else if (this.mode === 'solo' && match) this.renderer.status = this.tut ? null : goalTrack(this.match, this.stats.taken(this.localTeam));
    this.controls.keyPan(realDt);
    this.clock.pace = pace;
    this.clock.paused = this.paused && match;
    this.renderer.draw(this.eng, alpha, this.paused && !online ? 0 : dt, this.ui, this.clock);
    this.sound.update(dt);
  }
}
