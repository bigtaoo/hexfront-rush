// A part of the game that is fetched when it is first needed (a page, a strip, a language): one
// place for what happens when it does not come (D646). It is asked for once more after a short
// wait, since a phone's line often drops for a moment; a second failure goes to the fault report as
// `chunk` with the part's name, and on to the caller, who knows what the screen can do without it.
//
// Some browsers keep the failure of an import() for as long as the page lives and answer the
// second one from memory. There the retry is no help, and no harm.
//
//   lazy(chunks.climb, 'climb')   where chunks.climb is the import itself, spelled out for the bundler

import { faultReport, type FaultReport } from './faultReport';

/** Between the two tries (ms). */
export const RETRY_MS = 400;

export class Lazy {
  // Written out, not as parameter properties: `npm run econ` has node read this file as it is.
  private readonly faults: Pick<FaultReport, 'report'>;
  private readonly wait: (ms: number) => Promise<void>;

  constructor(
    faults: Pick<FaultReport, 'report'>,
    wait: (ms: number) => Promise<void> = (ms) => new Promise((done) => setTimeout(done, ms)),
  ) {
    this.faults = faults;
    this.wait = wait;
  }

  /** The part `fetch` brings; `name` is a fixed word of ours for the report, never a URL. */
  async load<T>(fetch: () => Promise<T>, name: string): Promise<T> {
    try {
      return await fetch();
    } catch {
      await this.wait(RETRY_MS);
    }
    try {
      return await fetch();
    } catch (err) {
      this.faults.report('chunk', name);
      throw err;
    }
  }
}

const chunks = new Lazy(faultReport);
/** The page's own; tests make a `Lazy` of theirs. */
export const lazy = chunks.load.bind(chunks) as Lazy['load'];
