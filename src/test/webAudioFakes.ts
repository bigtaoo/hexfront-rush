// The fakes the audio tests run on: Web Audio and <audio> stood in for by small classes that
// only record what the module asked them to do (vitest runs in node, so there is no DOM here).
// A sample is fetched as a buffer of its own length, which is how a decoded one says which file
// it is, and the fetches hang until the test calls deliver(): the point of several tests is what
// happens while the samples are still in the air. The fakes themselves are in fakes/
// (fakeAudioCtx.ts, fakeAudioEl.ts, fakeGain.ts, fakeParam.ts, fakeSource.ts); this file puts them
// in place.

import { Sound, type MuteState } from '../app/audio';
import type { AudioTiming } from '../app/audioTiming';
import { Ctx, FILE_BY_SIZE } from './fakes/fakeAudioCtx';
import { El } from './fakes/fakeAudioEl';
import type { Gain } from './fakes/fakeGain';

export interface Deck {
  el: El;
  g: Gain;
  level: number;
  holds: string | null;
  playing: boolean;
}
/** The private state the tests look at. */
export interface Inside {
  ctx: Ctx | null;
  master: Gain;
  sfxBus: Gain;
  musicBus: Gain;
  decks: Deck[];
  live: number;
  fade: { t: number } | null;
}
export const inside = (s: Sound): Inside => s as unknown as Inside;

/** Let every promise already made settle, without letting any timer run. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

export function rig(timing: AudioTiming | null = null) {
  const st = { sfx: false, music: false, sfxV: 1, musicV: 1, paused: false };
  const mute: MuteState = {
    sfxOff: () => st.sfx,
    musicOff: () => st.music,
    sfxVol: () => st.sfxV,
    musicVol: () => st.musicV,
    paused: () => st.paused,
  };
  const asked: string[] = [];
  /** The sample fetches still in the air; the test says when they land. */
  let waiting: (() => void)[] = [];
  FILE_BY_SIZE.clear();
  const body = (url: string): ArrayBuffer => {
    const file = url.slice(url.lastIndexOf('/') + 1).replace('.mp3', '');
    const size = FILE_BY_SIZE.size + 1;
    FILE_BY_SIZE.set(size, file);
    return new ArrayBuffer(size);
  };
  globalThis.fetch = ((url: string) => {
    asked.push(url);
    return new Promise((res) => {
      waiting.push(() => res({ arrayBuffer: () => Promise.resolve(body(url)) } as unknown as Response));
    });
  }) as unknown as typeof fetch;
  const sound = new Sound(mute, '/', timing);
  return {
    st,
    sound,
    asked,
    /** The samples arrive. */
    async deliver(): Promise<void> {
      const w = waiting;
      waiting = [];
      for (const f of w) f();
      await settle();
    },
    ctx: () => inside(sound).ctx!,
    decks: () => inside(sound).decks,
    master: () => inside(sound).master.gain,
    /** The cue files whose voices were started, in order. */
    started: () => inside(sound).ctx!.sources.filter((s) => s.started).map((s) => s.file),
    stopped: () => inside(sound).ctx!.sources.filter((s) => s.stopped).map((s) => s.file),
    voice: (file: string) => inside(sound).ctx!.sources.find((s) => s.started && s.file === file)!,
  };
}

/** A context as a browser hands it out before any gesture: suspended until resume() is asked. */
function LockedCtx(): Ctx {
  const c = new Ctx();
  c.state = 'suspended';
  return c;
}

/** Put the fakes where the module looks for them. Call from beforeEach. `locked`: contexts start
 *  suspended, as on a page nobody has touched yet (the default is a page allowed to autoplay). */
export function installWebAudio(locked = false): void {
  const noop = (): void => {};
  (globalThis as unknown as { window: unknown }).window = { AudioContext: locked ? LockedCtx : Ctx, addEventListener: noop, removeEventListener: noop };
  (globalThis as unknown as { Audio: unknown }).Audio = El;
}
