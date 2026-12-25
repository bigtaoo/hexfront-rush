// When the board behind the new home may stop being drawn. Nothing on it moves (the engine is not
// stepped, META-PLAN.md section 8), so once a picture is right it stays right until something the
// picture depends on changes: another board, another canvas size, a sheet of art that came in late, a
// tab shown again, a GPU context given back. Each of those is a `touch`, and the drawing goes on for a
// moment after the last one. The camera's glide is one too, for as long as it takes: on a slow machine
// that is longer than any clock would allow it.

/** How long after the last touch the board is still drawn (ms). */
export const SETTLE_MS = 1500;

/** Where the camera is (view/camera.ts); no `cam` before it was placed. */
export interface Eye {
  readonly cam: { readonly x: number; readonly y: number } | null;
  readonly scale: number;
}

/** To a hundredth of a unit: the glide closes in on its end for ever. */
const step = (n: number): number => Math.round(n * 100);

export class StillBoard {
  private touched = -Infinity;
  /** What was on the canvas at the last look: its size and the camera's place, in whole numbers. */
  private width = NaN;
  private height = NaN;
  private x = NaN;
  private y = NaN;
  private scale = NaN;

  constructor(
    /** A canvas sized anew is empty, whoever sized it. */
    private readonly canvas: () => { width: number; height: number },
    private readonly eye: () => Eye,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** What the board shows, or how, has changed: draw it again. */
  readonly touch = (): void => {
    this.touched = this.now();
  };

  /** Follows what the page itself can change without anyone here being told. */
  listen(canvas: EventTarget, page: EventTarget, win: EventTarget): this {
    canvas.addEventListener('webglcontextrestored', this.touch);
    page.addEventListener('visibilitychange', this.touch);
    win.addEventListener('resize', this.touch);
    return this;
  }

  /** The picture on the canvas is the right one. */
  get settled(): boolean {
    if (this.moved()) this.touch();
    return this.now() - this.touched > SETTLE_MS;
  }

  /** Whether the canvas or the camera is not as at the last look. Numbers only: it is asked before every
   *  frame, and a word made each time is rubbish to be collected (D683). */
  private moved(): boolean {
    const { width, height } = this.canvas(), { cam, scale } = this.eye();
    const x = cam ? step(cam.x) : Infinity, y = cam ? step(cam.y) : Infinity, s = step(scale);
    if (width === this.width && height === this.height && x === this.x && y === this.y && s === this.scale) return false;
    this.width = width;
    this.height = height;
    this.x = x;
    this.y = y;
    this.scale = s;
    return true;
  }
}
