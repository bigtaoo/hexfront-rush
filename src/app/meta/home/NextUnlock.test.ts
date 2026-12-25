// What opens next, read off the gate itself: no level is written down here.

import { describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { GOAL_WIN, STAGES_PER_CHAPTER, stageLabel } from '../../campaign';
import { freshSave, type Save } from '../../save';
import { COMMANDER_MAX, xpAt } from '../core/economy/commander';
import type { SystemId } from '../core/systems';
import { M } from '../ui/MetaLang';
import { NextUnlock } from './NextUnlock';

vi.mock('../ui/MetaLang', () => ({ M: (k: string, v?: object) => (v ? `${k} ${JSON.stringify(v)}` : k), metaLang: {} }));

function rig(change: (s: Save) => void = () => undefined, level?: number) {
  const save = freshSave();
  save.tutorialDone = true;
  change(save);
  const r = metaRig({ save, level });
  return { ...r, next: new NextUnlock(r.hub) };
}
const openAt = (r: ReturnType<typeof rig>, id: SystemId, lv: number) => r.hub.gate.open(id, { ...r.save, meta: { ...r.save.meta, xp: xpAt(lv) } });

describe('what opens next', () => {
  it('a system that waits for a commander level: the first one that opens it', () => {
    const r = rig();
    for (const id of ['tasks', 'pass', 'exped', 'talent', 'skins', 'relics', 'ascend', 'gear', 'mounts'] as const) {
      const lv = r.next.level(id)!;
      expect([id, openAt(r, id, lv), openAt(r, id, lv - 1)]).toEqual([id, true, false]);
      expect(r.next.says(id)).toBe(M('ui.unlockAt', { n: lv }));
    }
  });

  it('one that waits for a stage says which', () => {
    const r = rig();
    expect(r.next.level('arena')).toBeNull();
    expect(r.next.says('arena')).toBe(M('home.lockStage', { s: stageLabel(STAGES_PER_CHAPTER - 1) }));
  });

  it('one at a time, and the nearest level first', () => {
    const r = rig(), city: SystemId[] = ['mounts', 'gear', 'talent', 'skins'];
    const seen: SystemId[] = [];
    for (let lv = 1; lv <= COMMANDER_MAX; lv++) {
      r.save.meta.xp = xpAt(lv);
      const id = r.next.of(city);
      if (id && !seen.includes(id)) seen.push(id);
      if (id) expect(r.hub.gate.open(id)).toBe(false);
    }
    expect(seen.map((id) => r.next.level(id)!)).toEqual(seen.map((id) => r.next.level(id)!).sort((a, b) => a - b));
    expect(seen.at(-1)).toBe('mounts');
    expect(r.next.of(city)).toBeNull();
  });

  it('a stage keeps its place in the list', () => {
    const r = rig();
    expect(r.next.of(['arena', 'exped', 'elite'])).toBe('arena');
    r.save.stages = Array<number>(STAGES_PER_CHAPTER).fill(GOAL_WIN);
    expect(r.next.of(['arena', 'exped', 'elite'])).toBe('exped');
  });

  it('nothing this build has not got', () => {
    expect(rig(undefined, 3).next.of(['talent', 'gear'])).toBeNull();
  });
});
