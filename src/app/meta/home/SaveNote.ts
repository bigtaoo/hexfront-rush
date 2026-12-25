// The battle page's note that the progress was not kept: the browser's store is full or shut off, or
// the host refuses the save (faultReport.ts, `saveFail` on the bus). The session goes on as it is; a
// tap puts the note away until the next write that fails.

import { faultReport } from '../../../shared/faultReport';
import { M } from '../ui/MetaLang';
import { el, tap } from '../ui/el';

export class SaveNote {
  /** The failures the player has put away; the session's, for the page is built anew at every visit. */
  private static read = 0;

  readonly el: HTMLElement;

  constructor() {
    this.el = tap('m-home-unsaved', () => {
      SaveNote.read = SaveNote.failed();
      this.draw();
    }, '', el('span', '', M('home.unsaved')), el('b', '', '×'));
    this.draw();
  }

  draw(): void {
    this.el.classList.toggle('hidden', SaveNote.failed() <= SaveNote.read);
  }

  private static failed(): number {
    return faultReport.count('save_fail') + faultReport.count('store_held');
  }
}
