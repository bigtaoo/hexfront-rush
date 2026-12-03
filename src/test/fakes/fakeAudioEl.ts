// One of the fakes the audio tests run on (webAudioFakes.ts): an <audio> element, counting its
// plays and pauses.

export class El {
  src = '';
  preload = '';
  currentTime = 0;
  duration = 60;
  ended = false;
  paused = true;
  plays = 0;
  pauses = 0;
  play(): Promise<void> {
    this.paused = false;
    this.plays++;
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
    this.pauses++;
  }
}
