// The panel of a system nobody has written yet.

import { el } from './el';
import { icon } from './MetaIcon';
import { M } from './MetaLang';
import type { MetaPanel, PanelCtx } from './panel';

export class ComingSoon implements MetaPanel {
  build(ctx: PanelCtx): void {
    ctx.body.append(el('div', 'm-soon', icon('slot_locked', 'l'), el('b', '', M('ui.soon')), el('p', 'm-prose', M('ui.soonHint'))));
  }
}
