// Goes over the five pages of the home and, from there, into every panel a button leads to, and keeps
// what is said in each: scripts/lab/verify/crawl.mjs on the small DOM. Buttons are really pressed;
// only the opening of a panel is caught, noted, and done later on its own.

import type { FakeNode } from '../../ui/test/fakeNode';
import { FakeText } from '../../ui/test/fakeText';
import { PAGES, type PanelId } from '../../ui/panelList';
import type { HomeRig } from './homeRig';

/** What leads off the home or only puts something away. */
const SKIP = '[data-main], .m-home-card, .m-home-level, .m-home-plaque, .m-page, .m-frame-back, .m-back, .m-close';
/** A panel is in, or a page is turned. */
const SETTLE = 500;

export class HomeCrawl {
  /** What a page or panel says, by `page <id>` or the panel's id. */
  readonly said = new Map<string, string[]>();
  /** The entries on the home. */
  entries: string[] = [];
  private readonly queue: [PanelId, unknown][] = [];

  constructor(private readonly r: HomeRig) {}

  /** The panels reached. */
  get panels(): string[] {
    return [...this.said.keys()].filter((k) => !k.startsWith('page '));
  }

  /** Every word that `re` meets, with where it stands. */
  find(re: RegExp): string[] {
    return [...this.said].flatMap(([at, words]) => [...new Set(words.filter((w) => re.test(w)))].map((w) => `${at}: ${w}`));
  }

  async run(): Promise<this> {
    const { r } = this, { stack } = r.shell, open = stack.open.bind(stack), known = new Set<PanelId>();
    stack.open = (id, arg) => {
      if (known.has(id)) return;
      known.add(id);
      this.queue.push([id, arg]);
    };
    for (const page of PAGES) {
      // a guide or the day's check-in may have come by itself
      stack.closeAll();
      r.tab(page).click();
      await r.wait(SETTLE);
      if (r.q('.m-page[aria-current]').dataset.page !== page) continue;
      const pages = r.q('.m-stage');
      this.said.set(`page ${page}`, this.words(pages));
      if (page === 'battle') this.entries = pages.querySelectorAll('.m-entry').filter((e) => this.seen(e)).map((e) => e.dataset.entry!);
      await this.press(() => pages, 0);
    }
    for (let next = this.queue.shift(); next; next = this.queue.shift()) {
      stack.closeAll();
      const [id, arg] = next;
      open(id, arg);
      await r.wait(SETTLE);
      if (!stack.top) continue; // a page only turns there: it has been read
      this.said.set(id, this.words(this.top!));
      await this.press(() => this.top, 1, () => open(id, arg));
    }
    stack.open = open;
    stack.closeAll();
    return this;
  }

  /** What the style sheets and the panels hide a piece with. */
  private away(e: FakeNode): boolean {
    return (e as { hidden?: boolean }).hidden === true || e.className.split(' ').some((c) => c === 'hidden' || c === 'off' || c.endsWith('-none'));
  }

  private seen(e: FakeNode): boolean {
    for (let at: FakeNode | null = e; at; at = at.parentElement) if (this.away(at)) return false;
    return true;
  }

  private get top(): FakeNode | null {
    return (this.r.shell.stack.top?.frame.el as unknown as FakeNode | undefined) ?? null;
  }

  /** Presses what can be pressed in `root`; `back` has the panel up again when a press closed it. */
  private async press(root: () => FakeNode | null, depth: number, back?: () => void): Promise<void> {
    const { stack } = this.r.shell;
    const list = (): FakeNode[] => (root()?.querySelectorAll('button') ?? []).filter((b) => this.seen(b) && !b.disabled && !b.matches(SKIP));
    for (let i = 0; i < list().length; i++) {
      list()[i]!.click();
      await this.r.wait(30);
      while (stack.depth > depth) stack.close();
      if (stack.depth < depth) back?.();
      await this.r.wait(0);
    }
  }

  private words(root: FakeNode): string[] {
    const all: string[] = [];
    const walk = (e: FakeNode): void => {
      if (this.away(e)) return;
      for (const k of e.childNodes) {
        if (k instanceof FakeText) all.push(k.textContent.trim());
        else walk(k);
      }
      all.push(e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '');
    };
    walk(root);
    return all.filter(Boolean);
  }
}
