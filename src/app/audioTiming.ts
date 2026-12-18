// audio_open (D344): what opening the audio cost the page, sent once. A first tap that froze for
// three seconds was traced to the gesture's unlock (audio.ts), which used to build the whole chain
// inside the tap; long_frame only names the handler, so this says which part took the time:
//   ctx_ms     constructing the AudioContext (it asks the system for its output device)
//   chain_ms   the nodes, the two music decks and handing the samples to the decoder
//   early      the chain was built at boot, before any gesture (false: inside the first gesture)
//   tap_ms     the first gesture's unlock, start to end on the main thread
//   resume_ms  from that gesture until the context ran; 0 when it already did, -1 when it had not
//              RESUME_WAIT later (the event goes out then, so a context that never opens is counted)

import type { TrackData } from '../platform/types';

/** How long the first gesture waits for the context to run before the event goes without it, ms. */
export const RESUME_WAIT = 5000;

export class AudioTiming {
  private ctxMs = -1;
  private chainMs = -1;
  private early = false;
  private tapMs = -1;
  /** When the first gesture's unlock ended (ms, the clock's); null before it. */
  private at: number | null = null;
  private sent = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly emit: (data: TrackData) => void,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  now(): number {
    return this.clock();
  }

  /** The chain was built: the context's constructor took `ctxMs`, the rest `chainMs`. */
  built(ctxMs: number, chainMs: number, early: boolean): void {
    this.ctxMs = Math.round(ctxMs);
    this.chainMs = Math.round(chainMs);
    this.early = early;
  }

  /** The first gesture's unlock ran for `tapMs`; `running` when the context already runs. */
  gesture(tapMs: number, running: boolean): void {
    if (this.sent || this.at !== null) return;
    this.tapMs = Math.round(tapMs);
    this.at = this.clock();
    if (running) return this.send(0);
    this.timer = setTimeout(() => this.send(-1), RESUME_WAIT);
  }

  /** The context runs. Before the first gesture this says nothing (a page allowed to autoplay). */
  running(): void {
    if (this.sent || this.at === null) return;
    this.send(Math.round(this.clock() - this.at));
  }

  private send(resumeMs: number): void {
    clearTimeout(this.timer);
    this.sent = true;
    this.emit({ ctx_ms: this.ctxMs, chain_ms: this.chainMs, early: this.early, tap_ms: this.tapMs, resume_ms: resumeMs });
  }
}
