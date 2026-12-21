// frame_stall on a visible page with no frame, frame_resume when one comes (D348).
import { describe, expect, it } from 'vitest';
import { FrameGap, GAP_MS, MAX_GAPS } from './frameGap';

function gap() {
  const sent: string[] = [];
  const s = { now: 0, hidden: false };
  const g = new FrameGap((n, d) => void sent.push(`${n} ${String(d['gap_ms'] ?? d['frames'])}`), () => ({}), { get hidden() { return s.hidden; } }, () => s.now, () => 0);
  return { g, sent, s };
}

describe('a gap in the frames', () => {
  it('is told once as it is found and again with its length when a frame comes', () => {
    const { g, sent, s } = gap();
    g.frame();
    s.now = GAP_MS - 1;
    g.check();
    expect(sent).toEqual([]);
    s.now = GAP_MS;
    g.check();
    s.now = 4000;
    g.check();
    expect(sent).toEqual(['frame_stall 1']);
    g.frame();
    expect(sent).toEqual(['frame_stall 1', 'frame_resume 4000']);
  });

  it('is none on a hidden page, and the count starts over as the page shows', () => {
    const { g, sent, s } = gap();
    s.hidden = true;
    s.now = 60_000;
    g.check();
    s.hidden = false;
    s.now = 60_000 + GAP_MS - 1;
    g.check();
    expect(sent).toEqual([]);
  });

  it('stops after MAX_GAPS', () => {
    const { g, sent, s } = gap();
    for (let i = 0; i < MAX_GAPS + 2; i++) {
      s.now += GAP_MS;
      g.check();
      g.frame();
    }
    expect(sent.filter((x) => x.startsWith('frame_stall')).length).toBe(MAX_GAPS);
  });
});
