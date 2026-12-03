// One of the fakes the audio tests run on (webAudioFakes.ts): an AudioParam, recording where it
// stands and where it was last told to head for.

export class Param {
  /** Where the gain stands. */
  value: number;
  /** Where it was last told to head for. */
  aim: number;
  constructor(v = 1) {
    this.value = v;
    this.aim = v;
  }
  cancelScheduledValues(_t: number): void {}
  setValueAtTime(v: number, _t: number): void {
    this.value = v;
    this.aim = v;
  }
  setTargetAtTime(v: number, _t: number, _k: number): void {
    this.aim = v;
  }
}
