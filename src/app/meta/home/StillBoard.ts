// When the board behind the new home may stop being drawn. Nothing on it moves (the engine is not
// stepped, META-PLAN.md section 8), so once a picture is right it stays right until something the
// picture depends on changes: another board, another canvas size, a sheet of art that came in late, a
// tab shown again, a GPU context given back. Each of those is a `touch`, and the drawing goes on for a
// moment after the last one, which is also the time the backdrop's camera needs to come to rest.

/** How long after the last touch the board is still drawn (ms): the camera glides for about one. */
export const SETTLE_MS = 1500;

export class StillBoard {
  private touched = -Infinity;
  private size = '';

  constructor(
    private readonly canvas: () => Pick<HTMLCanvasElement, 'width' | 'height'>,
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

  /** The picture on the canvas is the right one. A canvas sized anew is empty, whoever sized it. */
  get settled(): boolean {
    const { width, height } = this.canvas(), size = `${width}x${height}`;
    if (size !== this.size) {
      this.size = size;
      this.touch();
    }
    return this.now() - this.touched > SETTLE_MS;
  }
}
