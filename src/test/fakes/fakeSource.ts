// One of the fakes the audio tests run on (webAudioFakes.ts): an AudioBufferSourceNode, recording
// whether it was started and stopped and which cue file it plays.

import type { Gain } from './fakeGain';
import { Param } from './fakeParam';

export class Src {
  buffer: { duration: number; file: string } | null = null;
  playbackRate = new Param(1);
  onended: (() => void) | null = null;
  out: Gain | null = null;
  started = false;
  stopped = false;
  connect(g: Gain): void {
    this.out = g;
  }
  start(): void {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  /** The cue file this voice is playing. */
  get file(): string {
    return this.buffer?.file ?? '?';
  }
}
