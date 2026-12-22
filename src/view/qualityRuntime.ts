import { UPDATE_PRIORITY, type Application, type Renderer as PixiRenderer } from 'pixi.js';
import { setFxLevel } from './fx';
import { lightLevel } from './lightLevel';
import { FrameClock } from './frameClock';
import { FrameGate } from './frameGate';
import { FrameGovernor, refreshCap } from './frameGovernor';
import { canvasDensity, frameResolution, LEVELS, targetFps, type LevelRange, type LevelSettings } from './quality';

// Drives the frame loop and applies quality levels (ported from standing's
// client/src/game/qualityRuntime.ts). Pixi's own ticker.maxFPS cannot be used: it still
// measures each frame's delta from the last skipped animation frame, so a 60 fps cap on a
// 120 Hz screen would run the game at half speed. Instead the ticker is stopped and stepped
// from our own requestAnimationFrame loop behind a FrameGate. Calm screens (no battle moving)
// get a lower cap, and their frames are left out of the governor's measure (frameGate.ts,
// frameGovernor.ts). The ticker runs on a
// FrameClock (as standing's), so the battle and the view step whole refreshes however late the
// frame's callback ran. Screens with no battle draw at the canvas's full density and battles at
// their level's resolution: the canvas is resized as the player goes in or out of a battle, never
// mid-battle (frameResolution); the results stay at the battle's, and while they come in the board
// is not drawn at all (hold; D195). The full density follows the screen's: a window dragged to another
// monitor, a page zoom, or a page first laid out hidden at 1x (watchDensity), and the window's size
// (quality.ts PIXEL_CAP). The light layers follow the level (lightLevel.ts). A frame that throws
// goes to onFault (boot.ts hands it to Game.fault, a FaultGuard: app/faultGuard.ts).

/** The WebGL renderer string, '' when the browser hides it. */
export function gpuName(renderer: PixiRenderer): string {
  const gl = (renderer as PixiRenderer & { gl?: WebGLRenderingContext }).gl;
  if (!gl) return '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  } catch {
    return '';
  }
}

/** Calls `onChange` with the new device pixel ratio each time it changes; returns a stop. */
export function watchDensity(onChange: (dpr: number) => void, win: Pick<Window, 'devicePixelRatio' | 'matchMedia'> | undefined = globalThis.window): () => void {
  let off = () => {};
  const arm = () => {
    off();
    if (typeof win?.matchMedia !== 'function') return;
    // a query on the ratio as it is now: it changes once, then a new one is armed on the new ratio
    const query = win.matchMedia(`(resolution: ${win.devicePixelRatio || 1}dppx)`);
    const changed = () => {
      onChange(win.devicePixelRatio || 1);
      arm();
    };
    query.addEventListener('change', changed);
    off = () => query.removeEventListener('change', changed);
  };
  arm();
  return () => off();
}

/** How often the frame's listeners run over a board that is not drawn (the sound wants 4 a second). */
const STILL_FPS = 10;

export class QualityRuntime {
  governor: FrameGovernor;
  private readonly gate: FrameGate;
  private readonly clock = new FrameClock();
  /** The screen's device pixel ratio (watchDensity). */
  private dpr: number;
  private last = 0;
  private wasCalm = true;
  /** A frame threw; must not throw itself. */
  onFault: (err: unknown) => void = (err) => console.error(err);

  constructor(
    private readonly app: Application,
    range: LevelRange,
    /** True while nothing fast is on screen: the menus, or a battle that is not moving. */
    private readonly calm: () => boolean = () => false,
    /** True while no battle is on screen (home, title, results): drawn at full density. */
    private readonly sharp: () => boolean = () => false,
    /** The most the canvas's density may follow the screen's up to (quality.densityCap). */
    private readonly cap = app.renderer.resolution,
    /** True while the canvas keeps its last frame and nothing is stepped: the results coming in
     *  over the board (result.ts holdsBoard). */
    private readonly hold: () => boolean = () => false,
    /** True while the canvas keeps its last frame but the frame's listeners go on (the sound, the
     *  watches), slowly: the new home over its still board (meta/home/HomeLink.ts). */
    private readonly still: () => boolean = () => false,
  ) {
    this.governor = new FrameGovernor(range);
    this.dpr = globalThis.window?.devicePixelRatio || 1;
    watchDensity((dpr) => (this.dpr = dpr));
    this.gate = new FrameGate(LEVELS[range.start].fps);
    // a later ticker.add() would otherwise start the ticker's own loop again
    app.ticker.autoStart = false;
    app.ticker.stop();
    // the render is ours to pass over: Pixi's own listener draws every tick
    app.ticker.remove(app.render, app);
    app.ticker.add(() => void (this.still() || app.render()), undefined, UPDATE_PRIORITY.LOW);
    this.apply();
    // the loop runs for the page's life: a fault restarts the page (app/faultGuard.ts) rather than
    // stopping the frames, so the density watch above is never unhooked either
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      if (this.hold()) return;
      const calm = this.calm();
      this.gate.fps = this.still() ? STILL_FPS : targetFps(this.settings, calm);
      if (!this.gate.pass(now)) return;
      // calm frames come slower on purpose and say nothing about the load, nor does the first
      // battle frame after them (its time runs from a calm frame)
      if (this.last > 0 && !calm && !this.wasCalm) this.governor.sample((now - this.last) / 1000, refreshCap(this.gate.vsync));
      this.last = now;
      this.wasCalm = calm;
      // a throw in any of the frame's listeners or the render goes to onFault, which recovers
      try {
        this.apply();
        app.ticker.update(this.clock.tick(now, this.gate.vsync));
      } catch (err) {
        this.onFault(err);
      }
    };
    requestAnimationFrame(loop);
  }

  /** A new range (the player picked another graphics mode): the governor starts over on it. */
  setRange(range: LevelRange): void {
    this.governor = new FrameGovernor(range);
  }

  /** The frame rate aimed at now (quality.ts targetFps): the battle's, or the calm one. */
  get fps(): number {
    return this.gate.fps;
  }

  get settings(): LevelSettings {
    return LEVELS[this.governor.level];
  }

  /** Sizes the canvas for this frame's screen; a no-op unless a battle came or went or the level moved. */
  private apply(): void {
    const { width, height } = this.app.screen;
    const res = frameResolution(this.sharp(), this.settings, canvasDensity(this.dpr, this.cap, width * height));
    const r = this.app.renderer;
    if (r.resolution !== res) r.resize(this.app.screen.width, this.app.screen.height, res);
    // the particle budget follows the level: a phone that stepped down sheds its embers first
    setFxLevel(this.settings.name);
    // and the battery saver goes without the light's two multiply layers (light.ts)
    lightLevel.set(this.settings.name);
  }
}
