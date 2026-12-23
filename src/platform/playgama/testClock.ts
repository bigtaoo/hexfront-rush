/** Bridge's waits, moved by hand. */
export class HandClock {
  private now = 0;
  private due: { at: number; fn: () => void }[] = [];
  readonly wait = (ms: number): Promise<void> => new Promise((fn) => void this.due.push({ at: this.now + ms, fn }));

  /** Lets everything already answered run through, then the time pass, then the same again. */
  async pass(ms = 0): Promise<void> {
    await settled();
    this.now += ms;
    const over = this.due.filter((d) => d.at <= this.now);
    this.due = this.due.filter((d) => d.at > this.now);
    for (const d of over) d.fn();
    await settled();
  }
}

async function settled(): Promise<void> {
  for (let i = 0; i < 100; i++) await Promise.resolve();
}
