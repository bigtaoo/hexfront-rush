// The single-machine input source (input.ts has the command format and the InputSource contract).

import { packCmd, type Cmd, type InputSource, type PackedCmd } from './input';

/** Single-machine source: commands land on the next tick the loop asks for. */
export class LocalInput implements InputSource {
  queue: Cmd[] = [];
  log: PackedCmd[] = [];
  push(cmd: Cmd | null): void {
    if (cmd) this.queue.push(cmd);
  }
  take(tick: number): Cmd[] {
    const out = this.queue;
    this.queue = [];
    for (const c of out) {
      c.tick = tick;
      this.log.push(packCmd(c));
    }
    return out;
  }
  /** Confirmed-ahead frames: always zero locally. */
  backlog(): number {
    return 0;
  }
}
