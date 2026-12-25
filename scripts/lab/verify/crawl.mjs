// The crawler of the sweep: what runs in the page (as its source text, `CRAWL`). It goes over the five
// pages and, from there, into every panel a button leads to, and writes down what is reachable and what
// is said there. Buttons are really pressed; only the opening of a panel is caught, noted, and done
// later on its own, so that one panel's presses do not run over another's.
//
// A press may also turn the page (a "+" of the purse goes to the shop) or close the panel it is in:
// after each one the crawler goes back to where it was. Until 0.12.5 it did not, and pressed the
// shop's buttons on all five pages: four panels reached of twenty-seven, and nothing said so (D710).

function install() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (e) => e.checkVisibility({ visibilityProperty: true });
  const says = (e) => (e.innerText ?? e.textContent).replace(/\s+/g, ' ').trim();
  const words = (root) => [...root.querySelectorAll('*')].filter(shown).flatMap((e) => [
    ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()),
    e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '',
  ]).filter(Boolean);
  const at = () => document.querySelector('[data-page][aria-current]')?.dataset.page;

  window.HexCrawl = {
    /** `alike`: how many buttons of one look are pressed in one place (a road has sixty tiles);
     *  `most`: how many buttons in all. */
    async run({ skip = '[data-main]', alike = 3, most = 60 } = {}) {
      const g = window.Hexfront.game, stack = g.meta.home.stack, real = stack.open.bind(stack);
      const seen = new Map(), queue = [], said = new Map(), out = { pages: {}, panels: {}, left: [], stuck: [], presses: 0 };
      let from = '';
      stack.open = (id, arg) => {
        if (seen.has(id)) return;
        seen.set(id, from);
        queue.push([id, arg]);
      };
      const hear = (place, root) => {
        if (!said.has(place)) said.set(place, new Set());
        for (const w of root ? words(root) : []) said.get(place).add(w);
      };
      /** Presses what is in `root()`. `home()` puts the place up again and says whether it had to. */
      const press = async (root, depth, home) => {
        const pressed = new Map();
        let left = most;
        const list = (tabs) => [...(root()?.querySelectorAll('button') ?? [])].filter((b) => shown(b) && !b.disabled && !b.matches(skip)
          && b.matches('[role=tab]') === tabs && !b.closest('.m-bar, .m-frame-back, .m-back, .m-close, .m-x') && (from === 'page shop' || !b.closest('.m-top')));
        const one = async (b) => {
          const by = says(b).slice(0, 40);
          out.presses++;
          b.click();
          await wait(25);
          // a quick match starts a frame after its tap: come too late, it shut the next panel (Linux)
          for (; g.launch.waiting; await wait(10));
          // a question or a popup says something of its own
          for (; stack.depth > depth; await wait(10)) {
            hear(`${from} > ${stack.top.id}`, stack.top.frame.el);
            stack.close();
          }
          if (g.state !== 'menu') {
            // it led off the home (a match, the campaign's map): noted, and back
            out.left.push({ from, state: g.state, by });
            g.toMenu();
            await wait(500);
            stack.closeAll();
          }
          await home();
          hear(from, root());
        };
        const all = async () => {
          for (let i = 0; left > 0 && i < list(false).length; i++) {
            const b = list(false)[i], look = `${b.className}|${b.dataset.entry ?? ''}`, n = pressed.get(look) ?? 0;
            // the banners of a page look alike and each leads somewhere else
            if (n >= alike && !b.matches('.m-banner, .btn')) continue;
            pressed.set(look, n + 1);
            left--;
            await one(b);
          }
        };
        await all();
        for (let i = 1; i < list(true).length; i++) {
          await one(list(true)[i]);
          await wait(100);
          hear(from, root());
          pressed.clear();
          await all();
        }
      };
      stack.closeAll();
      for (const page of ['shop', 'units', 'battle', 'city', 'adventure']) {
        const tab = () => document.querySelector(`[data-page="${page}"]`), locked = tab().classList.contains('locked');
        const root = () => document.querySelector('#meta .m-shell');
        from = `page ${page}`;
        tab().click();
        await wait(450);
        const here = at() === page;
        if (here) hear(from, root());
        out.pages[page] = {
          locked, at: at(),
          entries: [...root().querySelectorAll('[data-entry]')].filter(shown).map((e) => e.dataset.entry),
          banners: [...root().querySelectorAll('.m-stage .m-banner')].filter(shown).map((e) => says(e).slice(0, 60)),
        };
        if (here) {
          await press(root, 0, async () => {
            if (at() === page) return;
            tab().click();
            await wait(150);
          });
        }
        out.pages[page].words = [...(said.get(from) ?? [])];
        stack.closeAll();
      }
      while (queue.length) {
        const [id, arg] = queue.shift();
        const up = async (ms) => {
          real(id, arg);
          // a panel of a chunk of its own turns its wheel until it is there
          for (let t = 0; t < 20000 && stack.top?.id === id && !stack.top.panel; t += 50) await wait(50);
          await wait(ms);
        };
        from = id;
        await up(300);
        // a panel that is a page only turns there: it has been read
        if (!stack.depth) {
          if (!['shop', 'units', 'home', 'city', 'home.adventure'].includes(id)) out.stuck.push(id);
          continue;
        }
        const root = () => stack.top?.frame.el;
        hear(id, root());
        await press(root, 1, async () => {
          if (stack.depth < 1) await up(60);
        });
        out.panels[id] = { from: seen.get(id), words: [...said.get(id)] };
        stack.closeAll();
        await wait(60);
      }
      stack.open = real;
      // what the questions and the popups said, by `<place> > <its id>`
      out.popups = Object.fromEntries([...said].filter(([k]) => k.includes(' > ')).map(([k, v]) => [k, [...v]]));
      return out;
    },
  };
}

export const CRAWL = `(${install})()`;
