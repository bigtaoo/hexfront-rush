// One of the fakes the audio tests run on (webAudioFakes.ts): an AudioContext, keeping every voice
// it made. A decoded sample says which file it is by its buffer's length (FILE_BY_SIZE).

import type { El } from './fakeAudioEl';
import { Gain } from './fakeGain';
import { Param } from './fakeParam';
import { Src } from './fakeSource';

/** Each sample is fetched as a buffer of its own length, so a decoded one says which file it is. */
export const FILE_BY_SIZE = new Map<number, string>();

export class Ctx {
  currentTime = 0;
  state: 'running' | 'suspended' | 'interrupted' | 'closed' = 'running';
  destination = {};
  onstatechange: (() => void) | null = null;
  /** resume() was asked for, whether or not anything was suspended. */
  resumes = 0;
  sources: Src[] = [];
  createGain(): Gain {
    return new Gain();
  }
  createBufferSource(): Src {
    const s = new Src();
    this.sources.push(s);
    return s;
  }
  createDynamicsCompressor(): Record<string, Param | (() => void)> {
    return { threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param(), connect: () => {} };
  }
  createMediaElementSource(_el: El): { connect: () => void } {
    return { connect: () => {} };
  }
  decodeAudioData(ab: ArrayBuffer): Promise<{ duration: number; file: string }> {
    return Promise.resolve({ duration: 0.5, file: FILE_BY_SIZE.get(ab.byteLength) ?? '?' });
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    this.onstatechange?.();
    return Promise.resolve();
  }
  resume(): Promise<void> {
    this.resumes++;
    this.state = 'running';
    this.onstatechange?.();
    return Promise.resolve();
  }
}
