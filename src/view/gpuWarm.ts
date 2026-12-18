// Atlas pages sent to the GPU ahead of their first draw (D179). Pixi uploads a texture the first
// time something is drawn with it, and an upload is one long call that cannot be split: a full-size
// page and its mip levels took 16-55 ms on a desktop (the big troops' page the most), all of it in
// the frame that first drew from it. For the big troops' page that frame was the one a mystery or a
// barracks turned up an ogre, a colossus or a drake in front of the player. A late page is sent up
// here instead.
//
// When (D345): not in a frame of a match being played. The first run goes from the loading screen
// straight into the tutorial (D183), so "the first frame after the page is in" was the match's
// first frame for the small troops' page, and a frame some seconds into the first match for the big
// troops' one; on weak GPUs those were freezes of 1.3-3.2 s in front of a player who had not yet
// touched the game. So:
//   - a page goes up only while nothing is being played (`quiet`: the menu, the loading screen, a
//     pause, the results), one at a time, the next not before the GPU is through with the one
//     before (gpuSettle.ts);
//   - a match waits, under the loading screen, until its pages are up and settled (settled();
//     artGate.ts asks);
//   - a page that came in during a match stays down until the match is over, unless a troop drawn
//     from it is on the field (`wanted`): then it goes up at once, as its first draw would send it.

import type { Renderer, TextureSource } from 'pixi.js';
import { GpuSettle } from './gpuSettle';

/** A page went up: the upload call's ms, and the ms until the GPU was through with it. */
export type WarmReport = (page: number, uploadMs: number, settleMs: number) => void;

export class GpuWarm {
  private readonly queue: { page: number; source: TextureSource }[] = [];
  /** The page gone up that the GPU is not yet through with. */
  private flying: { page: number; at: number; uploadMs: number } | null = null;
  /** Pages a match waits for (settled): they go up whether or not a match is being played. */
  private readonly asked = new Set<number>();
  private readonly waits: { pages: readonly number[]; frames: number; done: () => void }[] = [];
  /** When the last upload began (the clock's ms); -1: none yet. */
  lastAt = -1;
  /** The page of the last upload; -1: none yet. */
  lastPage = -1;

  constructor(
    private readonly renderer: Renderer,
    private readonly settle: Pick<GpuSettle, 'begin' | 'done'> = new GpuSettle(renderer),
    private readonly report: WarmReport | null = null,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** A page's texture to send up (art.ts calls this as each late page comes in). */
  add(page: number, source: TextureSource): void {
    this.queue.push({ page, source });
  }

  /** Whether none of `pages` is waiting to go up or still on its way through the GPU. A page not
   *  handed over (not in yet, or given up) is not waited for. */
  ready(pages: readonly number[]): boolean {
    if (this.flying && pages.includes(this.flying.page)) return false;
    for (let i = 0; i < this.queue.length; i++) if (pages.includes(this.queue[i]!.page)) return false;
    return true;
  }

  /** Resolves once `pages` are up and the GPU is through with them, and `frames` more frames have
   *  been drawn after that. They go up even while a match is being played. */
  settled(pages: readonly number[], frames = 0): Promise<void> {
    for (const n of pages) this.asked.add(n);
    return new Promise((done) => this.waits.push({ pages, frames, done }));
  }

  /** One frame (app.ticker), before the game's. `quiet`: nothing is being played, so the next page
   *  waiting may go up; else only one asked for (settled) or one `wanted`: the pages of the troops
   *  on the field. One already drawn is already up (initSource does nothing then). */
  frame(quiet: boolean, wanted?: () => readonly number[]): void {
    if (this.flying && this.settle.done()) {
      const f = this.flying;
      this.flying = null;
      this.report?.(f.page, Math.round(f.uploadMs), Math.round(this.clock() - f.at));
    }
    // while a match waits for its pages only those go up: any other sent now would still be on
    // its way through the GPU as the match begins
    const waited = this.waits.length > 0;
    if (!this.flying && this.queue.length > 0) this.send(quiet && !waited, wanted);
    if (waited) this.answer();
  }

  /** Textures still waiting. */
  get pending(): number {
    return this.queue.length;
  }

  private send(quiet: boolean, wanted?: () => readonly number[]): void {
    let i = 0;
    if (!quiet) {
      const want = wanted?.() ?? [];
      i = this.queue.findIndex((q) => this.asked.has(q.page) || want.includes(q.page));
      if (i < 0) return;
    }
    const q = this.queue.splice(i, 1)[0]!;
    this.asked.delete(q.page);
    if (q.source.destroyed) return;
    const at = this.clock();
    this.renderer.texture.initSource(q.source);
    const uploadMs = this.clock() - at;
    this.settle.begin(q.source);
    this.flying = { page: q.page, at, uploadMs };
    this.lastAt = at;
    this.lastPage = q.page;
  }

  private answer(): void {
    for (let i = this.waits.length - 1; i >= 0; i--) {
      const w = this.waits[i]!;
      if (!this.ready(w.pages)) continue;
      if (w.frames-- > 0) continue;
      this.waits.splice(i, 1);
      w.done();
    }
  }
}
