// The long tasks counted while the home is up (D650).
import { expect, it } from 'vitest';
import { LongTasks } from './LongTasks';

class Watch {
  static supportedEntryTypes = ['longtask'];
  static last: Watch | null = null;
  waiting: { duration: number }[] = [];
  live = false;
  constructor(readonly f: (l: { getEntries(): { duration: number }[] }) => void) {
    Watch.last = this;
  }
  observe(): void {
    this.live = true;
  }
  disconnect(): void {
    this.live = false;
  }
  takeRecords(): { duration: number }[] {
    return this.waiting.splice(0);
  }
  say(...ms: number[]): void {
    this.f({ getEntries: () => ms.map((duration) => ({ duration })) });
  }
}

it('counts them and keeps the longest, the ones not handed over yet among them', () => {
  const t = new LongTasks(Watch as unknown as typeof PerformanceObserver);
  t.start();
  Watch.last!.say(60, 131.6);
  Watch.last!.waiting = [{ duration: 70 }];
  expect(t.stop()).toEqual({ long: 3, longest: 132 });
  expect(Watch.last!.live).toBe(false);
  t.start();
  expect(t.stop()).toEqual({ long: 0, longest: 0 });
});

it('says -1 where the browser does not tell, which is not the same as none', () => {
  const no = class { static supportedEntryTypes = ['paint']; } as unknown as typeof PerformanceObserver;
  for (const w of [undefined, no]) {
    const t = new LongTasks(w);
    t.start();
    expect(t.stop()).toEqual({ long: -1, longest: -1 });
  }
});
