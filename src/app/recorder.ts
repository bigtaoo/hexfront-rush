// Every match the player plays is recorded, in the background, for finding what went wrong in it
// afterwards (a troop stuck, pushed off the map, walking the long way): a stage, a quick match, the
// daily one, an online match. A recording is the smallest thing that plays the match again tick
// for tick: the replay of sim/replay.ts (the engine version, the config with its seed, every
// command with its tick, checkpoint hashes), labelled (replayStore.ts ReplayRecord).
//
// It goes to the sinks: this browser's store (the last KEEP matches, replayStore.ts) and, on the
// dev server, its disk (data/local-replays, server/replayDisk.ts), where `npm run replay` and
// whoever debugs read it. A match is saved when it ends (won, lost, drawn), when it is left (quit),
// and while the page is hidden mid-match (a tab closed never reaches the end), at most once per
// HIDDEN_TICKS of play; each save of one match replaces the last under the same id.
//
// The menu's demo and a replay being watched are not recorded. Nothing here leaves the machine:
// the shared upload is replayUpload.ts, behind its own switch.

import type { Engine } from '../sim/engine';
import type { PackedCmd } from '../sim/input';
import { enemyOf } from '../sim/rules';
import { stageLabel } from './campaign';
import type { MatchKind } from './campaignUi';
import type { RecEnd, ReplayRecord } from './replayStore';
import { HIDDEN_TICKS } from './replayUpload';

export type RecSink = (r: ReplayRecord) => unknown;

/** What the record says the match was: `1-3`, `1-3 hard`, `quick`, `daily 812`, and the meta game's own:
 *  `arena`, `exped 3` (the fight, from 1), `elite 7` (the stage, from 1), numbered as the telemetry's levels. */
export function matchLabel(m: MatchKind): string {
  if (m.kind === 'stage') return `${stageLabel(m.id)}${m.hard ? ' hard' : ''}`;
  if (m.kind === 'arena') return m.kind;
  if (m.kind === 'exped') return `${m.kind} ${m.step + 1}`;
  if (m.kind === 'elite') return `${m.kind} ${m.id + 1}`;
  return m.kind === 'daily' ? `daily ${m.day}` : 'quick';
}

const two = (n: number): string => String(n).padStart(2, '0');

/** `20261130-153012-solo-1-3-a1b2`: sorts by time, safe as a file name on every system. */
export function recordId(at: number, mode: string, label: string, salt: string): string {
  const d = new Date(at);
  const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
  const tag = label.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${stamp}-${mode}${tag && tag !== mode ? `-${tag}` : ''}-${salt}`;
}

const salt = (): string => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');

interface Live {
  id: string;
  at: number;
  engine: Engine;
  log: readonly PackedCmd[];
  mode: ReplayRecord['mode'];
  label: string;
  team: number;
}

export class Recorder {
  readonly sinks: RecSink[] = [];
  /** The last record saved (of any match). */
  last: ReplayRecord | null = null;
  private live: Live | null = null;
  /** The live match's last save: its tick and how it was saved. */
  private saved: { ticks: number; end: RecEnd } | null = null;

  constructor(
    private readonly build: string,
    private readonly now: () => number = Date.now,
    private readonly newSalt: () => string = salt,
  ) {}

  /** Hidden and leaving pages save the match so far (boot() calls this once). */
  listen(doc: Pick<Document, 'addEventListener' | 'visibilityState'>, win: Pick<Window, 'addEventListener'>): this {
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'hidden') this.hidden();
    });
    win.addEventListener('pagehide', () => this.hidden());
    return this;
  }

  /** A match began: `engine` plays it, `log` is its input source's command log (it grows as the
   *  match goes), `team` the player's side. A match still live is saved as left first. */
  start(engine: Engine, log: readonly PackedCmd[], o: { mode: ReplayRecord['mode']; label: string; team: number }): void {
    this.end();
    const at = this.now();
    this.live = { id: recordId(at, o.mode, o.label, this.newSalt()), at, engine, log, ...o };
    this.saved = null;
  }

  /** The live match ended (its result) or was left (quit); after this nothing is live. */
  end(): void {
    const live = this.live;
    if (!live) return;
    const r = live.engine.result;
    this.save(live, !r ? 'quit' : r.winner === live.team ? 'won' : r.winner === enemyOf(live.team) ? 'lost' : 'drawn');
    this.live = null;
  }

  /** The page was hidden: the live match so far, unless little was played since the last save. */
  hidden(): void {
    const live = this.live;
    if (!live || live.engine.result) return;
    if (this.saved && live.engine.tick - this.saved.ticks < HIDDEN_TICKS) return;
    this.save(live, 'hidden');
  }

  /** The live match as a record so far (not saved), else the last one saved. */
  current(): ReplayRecord | null {
    return this.live ? this.record(this.live, 'hidden') : this.last;
  }

  private record(live: Live, end: RecEnd): ReplayRecord {
    const replay = live.engine.makeReplay(live.log);
    return { kind: 'hexfront-replay', id: live.id, at: live.at, build: this.build, mode: live.mode, label: live.label, team: live.team, end, replay };
  }

  private save(live: Live, end: RecEnd): void {
    const ticks = live.engine.tick;
    if (ticks === 0) return;
    if (this.saved && this.saved.ticks === ticks && this.saved.end === end) return;
    this.saved = { ticks, end };
    let rec: ReplayRecord;
    try {
      rec = this.record(live, end);
    } catch (err) {
      console.warn('[hexfront] recording lost', err);
      return;
    }
    this.last = rec;
    for (const sink of this.sinks) {
      try {
        const p = sink(rec);
        if (p instanceof Promise) p.catch((err: unknown) => console.warn('[hexfront] recording not saved', err));
      } catch (err) {
        console.warn('[hexfront] recording not saved', err);
      }
    }
  }
}
