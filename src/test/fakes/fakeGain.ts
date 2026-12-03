// One of the fakes the audio tests run on (webAudioFakes.ts): a GainNode.

import { Param } from './fakeParam';

export class Gain {
  gain = new Param(1);
  connect(): void {}
}
