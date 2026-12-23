// "Are you sure": a question, a way back and one button that says what it does.

import { el } from './el';
import { MetaButton } from './MetaButton';
import { M } from './MetaLang';
import type { ConfirmOpts, MetaPanel, PanelCtx } from './panel';

export class ConfirmBox implements MetaPanel {
  /** `onYes` before the box closes. */
  constructor(private readonly o: ConfirmOpts, private readonly onYes: () => void) {}

  title(): string {
    return this.o.title;
  }

  build(ctx: PanelCtx): void {
    ctx.body.append(el('p', 'm-prose', this.o.text));
    const yes = (): void => {
      this.onYes();
      ctx.close();
    };
    ctx.foot.append(
      new MetaButton({ label: M('ui.cancel'), kind: 'wood', onTap: () => ctx.close() }).el,
      new MetaButton({ label: this.o.ok ?? M('ui.ok'), price: this.o.price, onTap: yes }).el,
    );
  }
}
