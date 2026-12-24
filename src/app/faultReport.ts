// One place to say that something went wrong and was survived (FIX-PLAN-0.12.5.md
// section 1.1): a save that would not be written, a till that threw, a listener that failed. The
// game goes on either way; this only makes the fault visible. Whoever sends it on (telemetry)
// subscribes with `onReport`; until someone does, reports are counted and nothing more.
//
// Each kind is passed on at most PER_KIND times a session, so a fault on every frame or every
// save never floods the channel; `count` keeps counting past that.

export type FaultKind =
  | 'save_fail'
  | 'save_reset'
  | 'save_newer'
  | 'store_held'
  | 'till'
  | 'bus'
  | 'panel'
  | 'chunk';

export interface Fault {
  kind: string;
  detail?: string;
}

export const PER_KIND = 5;

export class FaultReport {
  private readonly counts = new Map<string, number>();
  private readonly early: Fault[] = [];
  private listener: ((f: Fault) => void) | null = null;

  /** Says a fault; never throws, so it is safe in any catch. `kind` is one of FaultKind, or a name
   *  of the caller's own. */
  report(kind: FaultKind | (string & {}), detail?: string): void {
    const n = this.count(kind) + 1;
    this.counts.set(kind, n);
    if (n > PER_KIND) return;
    const fault: Fault = detail === undefined ? { kind } : { kind, detail };
    if (!this.listener) {
      this.early.push(fault);
      return;
    }
    this.tell(fault);
  }

  /** How often `kind` has been said this session, the ones not passed on included. */
  count(kind: string): number {
    return this.counts.get(kind) ?? 0;
  }

  /** Sends every report to `f` from now on, first the ones said before anybody listened (the save
   *  is read before the telemetry is up). One listener: a second one takes its place. */
  onReport(f: (fault: Fault) => void): void {
    this.listener = f;
    for (const fault of this.early.splice(0)) this.tell(fault);
  }

  private tell(fault: Fault): void {
    try {
      this.listener?.(fault);
    } catch (err) {
      console.error('faultReport', err);
    }
  }
}

/** The page's own; tests make theirs. */
export const faultReport = new FaultReport();
