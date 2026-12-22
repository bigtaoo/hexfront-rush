// A match's whole path in a few kilobytes, to hold one engine version against another: every
// tick's state hash is folded into a chain, and one byte of the chain is kept per tick. A tick that
// differs changes every link after it, so one stray tick cannot slip through (the odds that a changed
// chain still reads the same halve with every bit kept), and the first byte that differs is at or
// within a tick or two of the one that went wrong. A list of whole hashes would be four times the size and say no more.

export class Trajectory {
  private h = 0x811c9dc5;
  private readonly bytes: number[] = [];

  /** The state's hash after a tick. */
  add(hash: number): void {
    for (let k = 0; k < 4; k++) this.h = Math.imul(this.h ^ ((hash >>> (k * 8)) & 0xff), 0x01000193);
    this.bytes.push((this.h >>> 24) & 0xff);
  }

  get ticks(): number {
    return this.bytes.length;
  }

  /** The kept bytes, as text for a JSON fixture. */
  text(): string {
    return btoa(this.bytes.map((b) => String.fromCharCode(b)).join(''));
  }

  /** The first tick (from 1) where this path and a kept one part, 0 when they are the same path. */
  partsFrom(text: string): number {
    const kept = atob(text);
    const n = Math.max(kept.length, this.bytes.length);
    for (let i = 0; i < n; i++) if (kept.charCodeAt(i) !== this.bytes[i]) return i + 1;
    return 0;
  }
}
