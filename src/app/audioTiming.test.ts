// audio_open (D344): the chain is built at boot, the first gesture only resumes it, and the event
// says what each part took.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackData } from '../platform/types';
import { inside, installWebAudio, rig } from '../test/webAudioFakes';
import { AudioTiming, RESUME_WAIT } from './audioTiming';

/** A timing on a clock the test moves, with what it sent. */
function timed() {
  const sent: TrackData[] = [];
  const clock = { ms: 0 };
  return { sent, clock, timing: new AudioTiming((d) => sent.push(d), () => clock.ms) };
}

describe('the audio built at boot (D344)', () => {
  beforeEach(() => installWebAudio(true));

  it('has its context and chain before any gesture, and asks nothing of them', () => {
    const r = rig();
    r.sound.preload();
    const c = r.ctx();
    expect(c.state).toBe('suspended');
    expect(c.resumes).toBe(0);
    expect(r.decks().length).toBe(2);
  });

  it('starts no cue and no music until a gesture: nothing waits to burst out at the first tap', async () => {
    const r = rig();
    r.sound.preload();
    await r.deliver();
    r.sound.play('tap');
    r.sound.music('lobby');
    r.sound.update(0.016);
    expect(r.ctx().sources.length).toBe(0);
    expect(r.decks()[0]!.el.src).toBe('');
    expect(r.decks()[0]!.el.plays).toBe(0);
  });

  it('is resumed by the gesture, on the same context, and then sounds', async () => {
    const r = rig();
    r.sound.preload();
    await r.deliver();
    const c = r.ctx();
    r.sound.unlock();
    expect(inside(r.sound).ctx).toBe(c);
    expect(c.resumes).toBe(1);
    expect(c.state).toBe('running');
    r.sound.play('tap');
    r.sound.music('lobby');
    r.sound.update(0.016);
    expect(c.sources.length).toBe(1);
    expect(r.decks()[0]!.el.plays).toBe(1);
  });
});

describe('audio_open', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says the boot build and the gesture apart', () => {
    installWebAudio(true);
    const t = timed();
    const r = rig(t.timing);
    r.sound.preload();
    expect(t.sent.length).toBe(0);
    t.clock.ms = 900;
    r.sound.unlock();
    expect(t.sent).toEqual([{ ctx_ms: 0, chain_ms: 0, early: true, tap_ms: 0, resume_ms: 0 }]);
    r.sound.unlock();
    expect(t.sent.length).toBe(1);
  });

  it('says a chain that had to be built inside the gesture', () => {
    installWebAudio(true);
    const t = timed();
    const r = rig(t.timing);
    r.sound.unlock();
    expect(t.sent[0]).toMatchObject({ early: false, resume_ms: 0 });
  });

  it('goes out once on a page that may autoplay, at its first gesture', () => {
    installWebAudio();
    const t = timed();
    const r = rig(t.timing);
    r.sound.preload();
    expect(t.sent.length).toBe(0);
    r.sound.unlock();
    expect(t.sent).toEqual([{ ctx_ms: 0, chain_ms: 0, early: true, tap_ms: 0, resume_ms: 0 }]);
  });

  it('times each part on its clock', () => {
    const t = timed();
    t.timing.built(1234.4, 20.6, true);
    t.clock.ms = 5000;
    t.timing.gesture(3.2, false);
    expect(t.sent.length).toBe(0);
    t.clock.ms = 5140;
    t.timing.running();
    expect(t.sent).toEqual([{ ctx_ms: 1234, chain_ms: 21, early: true, tap_ms: 3, resume_ms: 140 }]);
    t.timing.running();
    vi.advanceTimersByTime(RESUME_WAIT);
    expect(t.sent.length).toBe(1);
  });

  it('goes out with -1 when the context never ran', () => {
    const t = timed();
    t.timing.built(5, 5, true);
    t.timing.running(); // before any gesture: says nothing
    t.timing.gesture(2, false);
    vi.advanceTimersByTime(RESUME_WAIT);
    expect(t.sent).toEqual([{ ctx_ms: 5, chain_ms: 5, early: true, tap_ms: 2, resume_ms: -1 }]);
  });
});
