// The atlas pages' way to the GPU as the art gate asks about it (gpuWarm.ts), for artGate.test.ts.

/** The pages' way to the GPU: `down` are in but not up yet; `land` puts them up. */
export class FakeWarm {
  readonly down = new Set<number>();
  readonly asked: number[][] = [];
  private readonly waits: { pages: readonly number[]; done: () => void }[] = [];
  ready(pages: readonly number[]): boolean {
    return pages.every((n) => !this.down.has(n));
  }
  settled(pages: readonly number[]): Promise<void> {
    this.asked.push([...pages]);
    return new Promise((done) => {
      this.waits.push({ pages, done });
      this.answer();
    });
  }
  async land(...pages: number[]): Promise<void> {
    for (const n of pages) this.down.delete(n);
    this.answer();
    await new Promise((r) => setTimeout(r, 0));
  }
  private answer(): void {
    for (const w of this.waits.splice(0)) {
      if (this.ready(w.pages)) w.done();
      else this.waits.push(w);
    }
  }
}
