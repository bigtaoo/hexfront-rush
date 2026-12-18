// Whether the GPU has finished with a texture sent up to it (D345). An upload call returns as soon
// as the browser has queued it: the work itself is done later, by the GPU's own process, and until
// it is through no frame reaches the screen. So a page "uploaded" under the loading screen could
// still freeze the first frames of the match that began right after: a frame 3.2 s long was seen
// with 55 ms of main-thread work in it. This draws once from the texture, small, into a texture of
// its own (a driver may put off the real work until the first draw, and a small draw reads the
// smallest mip level, so the whole chain has to be there), then leaves a fence behind it in the
// command stream and asks, frame by frame and without waiting, whether the GPU has passed it.

import { RenderTexture, Sprite, Texture, type Renderer, type TextureSource } from 'pixi.js';

/** Frames a texture counts as settled after where there is no fence to ask (WebGL 1). */
const BLIND_FRAMES = 2;
/** Frames a fence is asked at most: a GPU that never answers must not hold a match back for good. */
const MAX_FRAMES = 600;
/** The side of the texture drawn into, px. */
const SIDE = 2;

export class GpuSettle {
  private readonly gl: WebGL2RenderingContext | null;
  private sync: WebGLSync | null = null;
  /** Frames left before the texture counts as settled whatever the fence says. */
  private left = 0;
  private target: RenderTexture | null = null;
  private sprite: Sprite | null = null;

  constructor(private readonly renderer: Renderer) {
    const gl = (renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
    this.gl = gl && typeof gl.fenceSync === 'function' ? gl : null;
  }

  /** `source` has just been sent up: draw from it once and mark the place. */
  begin(source: TextureSource): void {
    this.end();
    this.draw(source);
    const gl = this.gl;
    this.left = gl ? MAX_FRAMES : BLIND_FRAMES;
    if (!gl) return;
    this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  /** Asked once a frame: whether the GPU is through with what begin() sent. */
  done(): boolean {
    if (this.left <= 0) return true;
    this.left--;
    const gl = this.gl;
    if (gl && this.sync) {
      // no wait: the answer as it stands. A lost context answers WAIT_FAILED, which is an end too
      if (gl.clientWaitSync(this.sync, 0, 0) === gl.TIMEOUT_EXPIRED && this.left > 0) return false;
    } else if (this.left > 0) return false;
    this.end();
    return true;
  }

  private end(): void {
    if (this.sync) this.gl?.deleteSync(this.sync);
    this.sync = null;
    this.left = 0;
  }

  private draw(source: TextureSource): void {
    const target = (this.target ??= RenderTexture.create({ width: SIDE, height: SIDE }));
    const sprite = (this.sprite ??= new Sprite());
    const tex = new Texture({ source });
    sprite.texture = tex;
    sprite.setSize(SIDE, SIDE);
    try {
      this.renderer.render({ container: sprite, target });
    } catch (err) {
      // the draw is a help, not a need: the fence still tells when the upload is through
      console.warn('[hexfront] warm draw failed', err);
    }
    sprite.texture = Texture.EMPTY;
    tex.destroy(false);
  }
}
