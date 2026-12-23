// A replay from a file: what Hexfront.replay() gives on the console (saved as .json), or one of the
// relay's shelf files (`<id>.json.gz`, server/replayShelf.ts), dropped onto the page on a local
// host to watch it (boot.ts). Both are checked by parseReplay before the engine sees them.

import type { Replay } from '../sim/replay';
import { ENGINE_VERSION, OLDEST_PLAYED } from '../sim/rules';
import { parseReplay } from '../sim/replayShape';
import type { ReplayRecord } from './replayStore';

/** The replay in a parsed JSON value: a bare replay, or a shelf document holding one. */
export function replayFromJson(x: unknown): Replay | null {
  const bare = parseReplay(x);
  if (bare) return bare;
  if (x && typeof x === 'object' && 'replay' in x) return parseReplay((x as { replay: unknown }).replay);
  return null;
}

/** The record a parsed JSON value is (the recorder's, as exported or on disk), with `rep` (its
 *  replay, already checked) in place; undefined for a bare replay or a shelf document. Watching
 *  one keeps it, so the bar's export writes back the same record, label and all. */
export function recordOf(x: unknown, rep: Replay): ReplayRecord | undefined {
  const d = x as Partial<ReplayRecord> | null;
  if (!d || typeof d !== 'object' || d.kind !== 'hexfront-replay' || typeof d.id !== 'string') return undefined;
  return { ...(d as ReplayRecord), replay: rep };
}

/** A dropped file's JSON (.json, or gzipped .json.gz), null when it is not JSON. */
export async function readJsonFile(file: Blob & { name: string }): Promise<unknown> {
  try {
    const text = file.name.endsWith('.gz')
      ? await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text()
      : await file.text();
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** The replay in a dropped file (.json, or gzipped .json.gz), null when it holds none. */
export async function readReplayFile(file: Blob & { name: string }): Promise<Replay | null> {
  return replayFromJson(await readJsonFile(file));
}

/** Why a replay of an engine version this one does not play (rules.ts playable) is not played, and how to watch it anyway (the replay
 *  bar's notice, `npm run replay`): this engine would play it differently, so it says so instead. */
export function versionNote(v: number): string {
  return `This replay is from engine v${v}; this build is v${ENGINE_VERSION}, which plays v${OLDEST_PLAYED} to v${ENGINE_VERSION} and would play this one wrong, so it is not played. ` +
    `To watch it, check out the commit that set it: git log -S "ENGINE_VERSION = ${v}" -- src/sim/rules.ts`;
}
