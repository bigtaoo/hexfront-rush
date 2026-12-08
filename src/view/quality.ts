// Adaptive render quality (ported from standing's client/src/game/quality.ts). A device starts
// on a level picked from what the browser reports (desktop or phone, cores, memory, GPU name),
// then a governor moves it with the measured frame rate: down quickly when frames run slow for
// a few seconds, up slowly after a long stable stretch. The browser does not expose the
// phone's temperature, but a hot phone throttles its CPU and GPU and its frames slow down, so
// frame rate stands in for heat. Auto never climbs above the start level.
//
// Levels only change looks, never the battle: it runs at its own fixed rate (StepLoop, app/stepLoop.ts).
// Screens with no battle on them (home, title) draw at the display's full density instead
// (frameResolution); a battle and the results over it at its level's. A screen under 2x (a desktop monitor) is drawn at up
// to 2 and shrunk by the browser (canvasDensity): drawn at 1, the board's sprites and small numbers
// came from their textures' smaller mip levels and looked soft. Up to: the canvas never holds more
// than PIXEL_CAP pixels, so a big monitor is drawn at less (a 4K one at 1x had been 33 M pixels). A 30 Hz display (an iPhone in Low
// Power Mode) is held on its level, not stepped down for frames it could never show (refreshCap).
// The governor is FrameGovernor (frameGovernor.ts); the frame limiter it runs behind, FrameGate
// (frameGate.ts).

export type QualityMode = 'auto' | 'high' | 'saver';
export const QUALITY_MODES: readonly QualityMode[] = ['auto', 'high', 'saver'];

export interface LevelSettings {
  name: string;
  /** Render resolution cap; the device pixel ratio caps it too. */
  resolution: number;
  fps: number;
}

// Each step down gives up resolution first and the frame rate last.
export const LEVELS: readonly LevelSettings[] = [
  { name: 'saver', resolution: 1.5, fps: 30 },
  { name: 'low', resolution: 2, fps: 60 },
  // the battle's top: a 3x phone's full density. The board's art is drawn for about 3 device
  // pixels a texture pixel's worth (art.ts PPU), and at 2 a 3x screen showed it upscaled and soft.
  // No MSAA (boot.ts: antialias only under 2x), which is what kept standing's 3x bundle from booting
  // on an iPhone 15; the iOS app stays at 2 (IOS_RESOLUTION), and the governor steps a slow phone down.
  { name: 'high', resolution: 3, fps: 60 },
];
const HIGH = LEVELS.length - 1;

/** The most pixels per logical pixel the canvas gets: a 3x phone's full density (web hosts). */
export const MAX_RESOLUTION = 3;
/** The iOS app's canvas cap: 2x, as standing's after its 3x bundle never booted on an iPhone 15. */
export const IOS_RESOLUTION = 2;

/** The density a screen under it is supersampled to, room allowing (PIXEL_CAP). */
export const SUPERSAMPLE = 2;
/** The most pixels the canvas holds: a 1080p screen's, supersampled to 2. A 1080p window and every
 *  phone keep what they had; a 1440p monitor at 1x is drawn at 1.5, a 4K one at 1, a 5K iMac at 1.5. */
export const PIXEL_CAP = 1920 * 1080 * SUPERSAMPLE * SUPERSAMPLE;

/** The canvas's full density on a screen of device pixel ratio `dpr` showing `cssPixels` logical
 *  pixels (0: not known yet): its own or SUPERSAMPLE whichever is more, at most the host's cap,
 *  and no more than keeps the canvas inside PIXEL_CAP - but never under 1. In eighths, so a window
 *  being dragged to size does not resize the canvas at every pixel. */
export function canvasDensity(dpr: number, cap: number, cssPixels = 0): number {
  const want = Math.min(cap, Math.max(dpr || 1, SUPERSAMPLE));
  const room = cssPixels > 0 ? Math.sqrt(PIXEL_CAP / cssPixels) : Infinity;
  return Math.max(1, Math.floor(Math.min(want, room) * 8) / 8);
}

/** At or under this much memory (navigator.deviceMemory, GB) the atlas loads at half size (art.ts). */
export const HALF_ATLAS_GB = 4;

/** What an Apple phone or tablet tells of itself that decides its atlas pages (Safari says nothing
 *  of its memory): its pixel ratio, the host (the iOS app caps the canvas: densityCap) and the long
 *  side of its screen in logical pixels. */
export interface AppleScreen {
  dpr: number;
  host: string;
  long: number;
}
/** iPhones with a screen's long side under this are the ones from before the iPhone X (the Plus
 *  models, 414 x 736 at 3x), with 2 or 3 GB: they get the half pages at any pixel ratio. */
export const IOS_SMALL_LONG = 812;

/** An iPhone, iPad or iPod: by name, or an iPad asking for the desktop site (it says it is a Mac,
 *  but one with a touch screen), or the iOS app. */
export function isApple(ua: string, touchPoints: number, host: string): boolean {
  return host === 'ios' || /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

/** Whether the atlas pages load at half size, a quarter of their texture memory (art.ts setHalfArt):
 *  on a device that says it has HALF_ATLAS_GB or less, and in the battery saver. The sprites keep
 *  their size on screen. Read once at the start: switching the saver later takes a reload.
 *  An iPhone or iPad (`apple`; Safari keeps its memory to itself) gets them too unless it draws the
 *  battle at a full 3x, the one case the full pages are seen at all (D179): a page's texel is 1/PPU of
 *  a hex radius, and under 3x the board shows fewer device pixels a hex than the half page holds,
 *  so with the nearest mip level (art.ts) the full page is drawn from its half-size mip anyway. The
 *  older 3x iPhones (IOS_SMALL_LONG) get them as well: 2 to 3 GB shared by the GPU and the page. */
export function halfAtlas(memoryGB: number, mode: QualityMode, apple: AppleScreen | null = null): boolean {
  if (mode === 'saver' || (memoryGB > 0 && memoryGB <= HALF_ATLAS_GB)) return true;
  if (!apple || memoryGB > 0) return false;
  return Math.min(apple.dpr || 1, densityCap(apple.host)) < MAX_RESOLUTION || apple.long < IOS_SMALL_LONG;
}

/** The most pixels per logical pixel the canvas gets on host `host`. */
export function densityCap(host: string): number {
  return host === 'ios' ? IOS_RESOLUTION : MAX_RESOLUTION;
}

/** The render resolution for a frame. Calm screens with no battle (home, title) barely move,
 *  so they get the canvas's full density (`device`, the most the host allows); a battle, its
 *  skill picks, its tutorial and the results over it draw at the level's resolution. */
export function frameResolution(sharp: boolean, level: LevelSettings, device: number): number {
  return sharp ? device : Math.min(device, level.resolution);
}

/** Frame rate cap off the battlefield (home, title, results, skill picks): those screens
 *  barely move, and a phone that never gets hot never steps its level down for the battery. */
export const CALM_FPS = 30;

export function targetFps(s: LevelSettings, calm: boolean): number {
  return calm ? Math.min(CALM_FPS, s.fps) : s.fps;
}

export interface DeviceInfo {
  mobile: boolean;
  /** Logical CPU cores and memory in GB, 0 when the browser does not say. */
  cores: number;
  memoryGB: number;
  /** WebGL renderer string, '' when hidden. */
  gpu: string;
}

export interface LevelRange {
  start: number;
  min: number;
  max: number;
}

/** GPU names that mean a software renderer, and known weak phone GPUs. The Mali-G57 is one (D194):
 *  a Galaxy A16 (G57 MC2) draws a battle at 60 fps at 2x (low) but 51-52 at its full 2.75 (high),
 *  short of fill rate with the script at 6 ms a frame (2026-12-08). */
export const SOFTWARE_GPU = /swiftshader|llvmpipe|software|basic render/i;
export const WEAK_GPU = /mali-[t4]|mali-g(31|51|52|57)\b|adreno\D*[2-5]\d\d\b|powervr|sgx/i;

/** WebKit (Safari, the iOS app's web view) reports this for every Apple GPU. It also hides the
 *  memory and gives no more than a few cores, so on an iPhone those say nothing. */
export const APPLE_GPU = /apple/i;

/** Level a device starts on in auto mode: the top one unless it looks weak. */
export function startLevel(d: DeviceInfo): number {
  if (!d.mobile) return SOFTWARE_GPU.test(d.gpu) ? HIGH - 1 : HIGH;
  const apple = APPLE_GPU.test(d.gpu);
  const hints = [d.memoryGB > 0 && d.memoryGB <= 3, !apple && d.cores > 0 && d.cores <= 4, WEAK_GPU.test(d.gpu) || SOFTWARE_GPU.test(d.gpu)].filter(Boolean).length;
  return Math.max(0, HIGH - hints);
}

export function levelRange(mode: QualityMode, d: DeviceInfo): LevelRange {
  if (mode === 'high') return { start: HIGH, min: HIGH, max: HIGH };
  if (mode === 'saver') return { start: 0, min: 0, max: 0 };
  const start = startLevel(d);
  return { start, min: 0, max: start };
}
