// Atlas pages sent to the GPU ahead of their first draw (D179). Pixi uploads a texture the first
// time something is drawn with it, and an upload is one long call that cannot be split: a full-size
// page and its mip levels took 16-55 ms on a desktop (the big troops' page the most), all of it in
// the frame that first drew from it. For the big troops' page that frame was the one a mystery or a
// barracks turned up an ogre, a colossus or a drake in front of the player. A late page is sent up
// here instead, in the first frame after it is in, which is almost always one on the menu.

import type { Renderer, TextureSource } from 'pixi.js';

export class GpuWarm {
  private readonly queue: TextureSource[] = [];

  constructor(private readonly renderer: Renderer) {}

  /** A texture to send up (art.ts calls this as each late page comes in). */
  add(source: TextureSource): void {
    this.queue.push(source);
  }

  /** One frame (app.ticker): the next texture waiting goes up, one a frame, as each is one long call.
   *  One already drawn is already up (initSource does nothing then). */
  frame(): void {
    const s = this.queue.shift();
    if (s && !s.destroyed) this.renderer.texture.initSource(s);
  }

  /** Textures still waiting. */
  get pending(): number {
    return this.queue.length;
  }
}
