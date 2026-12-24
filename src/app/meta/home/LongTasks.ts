// The browser's own count of the tasks that held the page for 50 ms and more, over a stretch of time:
// how many and the longest. Chrome tells; Safari and Firefox do not, and there both are -1.

export class LongTasks {
  private long = 0;
  private longest = 0;
  private watch: PerformanceObserver | null = null;

  constructor(private readonly Watch: typeof PerformanceObserver | undefined = globalThis.PerformanceObserver) {}

  /** Counts from here, the task under way included. */
  start(): void {
    this.watch?.disconnect();
    this.watch = null;
    this.long = this.longest = 0;
    const { Watch } = this;
    if (!Watch?.supportedEntryTypes?.includes('longtask')) return;
    this.watch = new Watch((list) => this.add(list.getEntries()));
    this.watch.observe({ type: 'longtask' });
  }

  stop(): { long: number; longest: number } {
    if (!this.watch) return { long: -1, longest: -1 };
    this.add(this.watch.takeRecords());
    this.watch.disconnect();
    this.watch = null;
    return { long: this.long, longest: Math.round(this.longest) };
  }

  private add(tasks: readonly { duration: number }[]): void {
    for (const { duration } of tasks) {
      this.long++;
      this.longest = Math.max(this.longest, duration);
    }
  }
}
