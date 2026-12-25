// js_error (D648): what went wrong on this page, said in words. performance_sample only counts the
// errors; this says which ones. Three sources: an error nobody caught, a promise nobody caught, and
// what the game caught and survived (faultReport.ts: the save, the till, a listener, a panel, a
// chunk, a frame).
//
//   js_error  {kind: 'error' | 'rejection' | the fault report's kind, message, at, screen}
//
// `message` is the only free text the telemetry sends, and faultText.ts takes out of it whatever
// could be a player's; `at` is a bare file name with line and column. The same fault goes out once,
// at most MAX_RAW uncaught and MAX_SAID survived ones a session, and outside the match's budget
// (telemetry.ts MATCH_CAP): a fault late in a long match is the one we want to hear of.

import type { TrackData } from '../platform/types';
import type { FaultReport } from '../shared/faultReport';
import { faultAt, faultText } from './faultText';
import { GAME_VERSION } from '../shared/version';

/** At most this many errors and rejections nobody caught, a session. */
export const MAX_RAW = 5;
/** At most this many faults the game survived, a session. */
export const MAX_SAID = 10;

export class FaultTele {
  private readonly told = new Set<string>();
  private raw = 0;
  private said = 0;

  constructor(
    private readonly send: (name: string, data: TrackData) => void,
    private readonly screen: () => string,
  ) {}

  /** Listens to the window and to the fault report. `count` is told of every uncaught one, also
   *  those that are not sent (performance_sample's sums). */
  listen(win: Window, report: Pick<FaultReport, 'onReport'>, count: (kind: 'js_error' | 'unhandled_rejection') => void): void {
    win.addEventListener('error', (e) => {
      count('js_error');
      const file = /([\w.-]+)(?:\?.*)?$/.exec(e.filename ?? '')?.[1];
      this.uncaught('error', faultText(e.error ?? e.message), file ? `${file}:${e.lineno}:${e.colno}` : '');
    });
    win.addEventListener('unhandledrejection', (e) => {
      count('unhandled_rejection');
      this.uncaught('rejection', faultText(e.reason), faultAt(e.reason));
    });
    report.onReport(({ kind, detail }) => {
      const m = /^(.*) @([\w.-]+:\d+:\d+)$/.exec(detail ?? '');
      if (this.said < MAX_SAID && this.tell(kind, faultText(m?.[1] ?? detail ?? ''), m?.[2] ?? '')) this.said++;
    });
  }

  private uncaught(kind: string, message: string, at: string): void {
    if (this.raw < MAX_RAW && this.tell(kind, message, at)) this.raw++;
  }

  /** False: it has been said before. */
  private tell(kind: string, message: string, at: string): boolean {
    const key = `${kind} ${message} ${at}`;
    if (this.told.has(key)) return false;
    this.told.add(key);
    try {
      this.send('js_error', { kind, message, at, screen: this.screen(), game_version: GAME_VERSION });
    } catch {
      /* telemetry never breaks the game */
    }
    return true;
  }
}
