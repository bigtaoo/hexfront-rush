// The kit on show: http://localhost:<port>/?kit=1&lang=de&at=tasks. The shell with made-up contents,
// every panel id opens. `window.__kit` is for the script that measures it (docs/meta/kit.md).

import './showcase.css';
import { loadLang, setLang } from '../../../../shared/i18n';
import { atlas } from '../../../../view/art';
import type { PanelMaker } from '../panel';
import { PanelBook } from '../PanelBook';
import { PAGE_PANEL, PANEL_IDS, type PageId, type PanelId } from '../panelList';
import { MetaShell } from '../MetaShell';
import { M } from '../MetaLang';
import { PAGES_DEMO } from './demoPages';
import { PANELS_DEMO } from './demoPanels';
import { parts, pictures, rewards } from './demoParts';

/** The shelves of pieces stand in for panels no demo has. */
const SHELVES: Partial<Record<PanelId, PanelMaker>> = { gear: parts, 'home.career': rewards, 'tasks.achievements': pictures };
/** The pop-ups that are no panel. */
const POPS = ['pop.gain', 'pop.confirm', 'pop.info', 'pop.toast'] as const;

export class Showcase {
  readonly views: readonly string[] = [...(Object.keys(PAGE_PANEL) as PageId[]).map((p) => `page.${p}`), ...Object.keys({ ...PANELS_DEMO, ...SHELVES }), 'arena', ...POPS];

  private constructor(private readonly shell: MetaShell) {}

  static async open(q: URLSearchParams): Promise<Showcase> {
    window.__hfLoad?.done(); // hidden by hand it would be back after 25 s, as a start that failed
    document.getElementById('menu')?.classList.add('hidden');
    await Showcase.speak(q.get('lang') ?? 'en');
    await atlas.loadArt();
    const book = new PanelBook();
    book.add(PAGES_DEMO);
    book.add(PANELS_DEMO);
    book.add(SHELVES);
    const host = document.getElementById('meta')!;
    const shell = await MetaShell.mount(host, { book });
    shell.setTop({
      lv: 23, xp: { value: 640, max: 900 }, power: 128400, dot: true,
      pills: [
        { icon: 'rw_crowns', value: 48200, name: M('ui.good.crowns') },
        { icon: 'rw_gems', value: 1280, name: M('ui.good.gems'), onMore: () => shell.openPanel('shop') },
      ],
    });
    shell.setPages({ units: { dot: true }, city: { dot: 2 }, adventure: q.has('locked') ? { locked: M('ui.unlockAt', { n: 4 }) } : {} });
    const me = new Showcase(shell);
    me.show(q.get('at') ?? 'page.battle');
    Object.assign(window, { __kit: me });
    return me;
  }

  /** Any language, as the settings would change it. */
  static async speak(lang: string): Promise<void> {
    setLang(lang);
    await loadLang();
    document.documentElement.lang = lang;
  }

  speak(lang: string): Promise<void> {
    return Showcase.speak(lang);
  }

  /** One view and nothing over it. */
  show(at: string): void {
    const { shell } = this, page = at.startsWith('page.') ? (at.slice(5) as PageId) : 'battle';
    shell.stack.closeAll();
    shell.show(page);
    if ((PANEL_IDS as readonly string[]).includes(at)) shell.openPanel(at as PanelId);
    if (at === 'pop.gain') void shell.stack.gain([{ k: 'crowns', n: 2500 }, { k: 'gems', n: 40 }, { k: 'card', id: 11, n: 3 }, { k: 'card', id: 2, n: 8 }, { k: 'breakcard', id: 5, n: 1 }]);
    if (at === 'pop.confirm') void shell.stack.confirm({ title: M('ui.sys.commander'), text: M('ui.soonHint'), ok: M('ui.upgrade'), price: { icon: 'rw_gems', n: 2400 } });
    if (at === 'pop.info') shell.stack.info({ icon: 'rw_medal', name: M('ui.good.medal'), rarity: 1, owned: 1234, text: M('ui.soonHint'), source: M('ui.sys.exped'), onSource: () => shell.openPanel('exped') });
    if (at === 'pop.toast') {
      shell.stack.toast(M('ui.lacking', { name: M('ui.good.breakcard') }), 'rw_gems');
      shell.stack.toast(M('ui.failed'));
    }
  }
}
