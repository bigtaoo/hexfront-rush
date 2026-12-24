// The crawler of the sweep: what runs in the page (as its source text, `CRAWL`). It goes over the five
// pages and, from there, into every panel a button leads to, and writes down what is reachable and what
// is said there. Buttons are really pressed; only the opening of a panel is caught, noted, and done
// later on its own, so that one panel's presses do not run over another's.

function install() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (e) => e.checkVisibility({ visibilityProperty: true });
  const says = (e) => (e.innerText ?? e.textContent).replace(/\s+/g, ' ').trim();
  const words = (root) => [...root.querySelectorAll('*')].filter(shown).flatMap((e) => [
    ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()),
    e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? '',
  ]).filter(Boolean);

  window.HexCrawl = {
    async run({ skip = '[data-main], .m-home-card, .m-home-level, .m-home-plaque', most = 60 } = {}) {
      const g = window.Hexfront.game, stack = g.meta.home.stack, real = stack.open.bind(stack);
      const seen = new Map(), queue = [], out = { pages: {}, panels: {}, left: [] };
      let from = '';
      stack.open = (id, arg) => {
        if (seen.has(id)) return;
        seen.set(id, from);
        queue.push([id, arg]);
      };
      const press = async (root, depth, back) => {
        const list = () => [...root().querySelectorAll('button')].filter((b) => shown(b) && !b.disabled && !b.matches(skip) && !b.closest('.m-bar'));
        for (let i = 0; i < Math.min(list().length, most); i++) {
          const b = list()[i];
          if (!b || b.closest('.m-frame-back, .m-back, .m-close')) continue;
          b.click();
          await wait(25);
          while (stack.depth > depth) stack.close(), await wait(10);
          if (g.state !== 'menu') {
            // it led off the home (a match, the campaign's map): noted, and back
            out.left.push({ from, state: g.state, by: says(b).slice(0, 40) });
            g.toMenu();
            await wait(500);
          }
          if (depth && stack.depth < depth) back(); // the button was the panel's way out
        }
      };
      stack.closeAll();
      for (const page of ['shop', 'units', 'battle', 'city', 'adventure']) {
        const tab = document.querySelector(`[data-page="${page}"]`), locked = tab.classList.contains('locked');
        from = page;
        tab.click();
        await wait(450);
        const root = () => document.querySelector('#meta');
        const at = document.querySelector('[data-page][aria-current]')?.dataset.page;
        out.pages[page] = {
          locked, at, words: at === page ? words(root()) : [],
          entries: [...root().querySelectorAll('[data-entry]')].filter(shown).map((e) => e.dataset.entry),
          cards: [...root().querySelectorAll('.m-home-card')].filter(shown).map((e) => says(e).slice(0, 60)),
        };
        if (at === page) await press(root, 0);
        stack.closeAll();
      }
      while (queue.length) {
        const [id, arg] = queue.shift();
        from = id;
        real(id, arg);
        await wait(500);
        // a panel that is a page only turns there: it has been read
        if (!stack.depth) continue;
        const layer = stack.top;
        out.panels[id] = { from: seen.get(id), words: words(layer.frame.el) };
        await press(() => stack.top?.frame.el ?? document.createElement('div'), 1, () => real(id, arg));
        stack.closeAll();
        await wait(60);
      }
      stack.open = real;
      // the whole document, what is hidden too
      out.all = document.body.textContent.replace(/\s+/g, ' ');
      return out;
    },
  };
}

export const CRAWL = `(${install})()`;
