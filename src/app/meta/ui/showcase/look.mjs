// What the two measuring scripts share (measure.mjs: the showcase; measureReal.mjs: the game's own
// panels): the look at a screen that runs in the page, the wait before it, and the report.

/** Runs in the page: what is wrong with the view on top, one line each; `within`: with this element
 *  of the page's instead (partList.ts). */
export function look(within) {
  const out = new Set();
  const W = innerWidth, H = innerHeight;
  const root = document.getElementById('meta');
  const layers = [...root.querySelectorAll('.m-layer:not(.hidden):not(.leaving)')];
  const top = layers.at(-1);
  const over = top?.classList.contains('dialog') || !top ? [] : [top];
  const at = within ? [document.querySelector(within)] : top ? (over.length ? over : [top]) : [root];
  const name = (e) => {
    const cls = [...e.classList].slice(0, 2).join('.');
    const up = e.closest('.m-row, .m-cell, .m-banner, .m-rail, .m-bar, .m-top, .m-foot, .m-head, .m-hero');
    return `${up && up !== e ? `${up.classList[0]} ` : ''}${cls || e.tagName.toLowerCase()} "${(e.textContent ?? '').trim().slice(0, 28)}"`;
  };
  const seen = (e) => {
    const s = getComputedStyle(e);
    // cut down to nothing: words for a screen reader only
    return s.visibility !== 'hidden' && s.opacity !== '0' && s.clipPath !== 'inset(50%)' && e.getClientRects().length > 0;
  };
  const texts = [];
  for (const part of at) {
    for (const e of within ? [part, ...part.querySelectorAll('*')] : part.querySelectorAll('*')) {
      // the artist's checklist: names of files; the results' rays and paper go past every edge; a star
      // is a picture with its letter unseen under it
      if (!seen(e) || e.closest('.k-icons, .glory, .confetti, .si')) continue;
      const r = e.getBoundingClientRect();
      const scroller = e.closest('.scroll');
      // a bar's fill and a figure's sheet go past the box that clips them
      const within = e.parentElement?.closest('.m-track, .m-ico, svg');
      if (within && within !== e && !e.matches('button')) continue;
      if (r.width && (r.left < -1 || r.right > W + 1) && !e.closest('.m-tabs')) out.add(`off the side: ${name(e)}`);
      if (r.height && !scroller && (r.top < -1 || r.bottom > H + 1)) out.add(`off the screen: ${name(e)}`);
      if ((e.matches('button, [role=button], [role=tab]')) && !e.disabled && (r.width < 40 || r.height < 40)) {
        // the area that takes a tap can be larger than what is drawn (::after)
        const a = getComputedStyle(e, '::after');
        const grow = a.content !== 'none' && a.position === 'absolute' ? -2 * parseFloat(a.top || '0') : 0;
        if (r.height + grow < 40 || r.width + grow < 40) out.add(`small to touch ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`);
      }
      if (e.classList.contains('m-cut')) out.add(`ends in dots: ${name(e)}`);
      const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
      for (const n of own) {
        const g = document.createRange();
        g.selectNodeContents(n);
        const t = g.getBoundingClientRect();
        if (!t.width) continue;
        texts.push({ e, r: t });
        // inside every ancestor that clips
        for (let p = e; p && p !== document.body; p = p.parentElement) {
          const s = getComputedStyle(p), b = p.getBoundingClientRect();
          const button = p.matches('button');
          const give = e.matches('.m-cellName') ? 4.5 : 1.5; // a cell's name may stand in the gap beside it (parts.css)
          if ((s.overflowX !== 'visible' || button) && (t.left < b.left - give || t.right > b.right + give)) { out.add(`cut at the side: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
          if (!p.classList.contains('scroll') && (s.overflowY === 'hidden' || button) && (t.top < b.top - 3 || t.bottom > b.bottom + 3)) { out.add(`cut in height: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
          if (p.classList.contains('scroll')) break;
        }
        // a word in two pieces (CJK breaks anywhere)
        if (!/[぀-ヿ㐀-鿿가-힯]/.test(n.data)) {
          for (const m of n.data.matchAll(/[^\s-]+/g)) {
            g.setStart(n, m.index);
            g.setEnd(n, m.index + m[0].length);
            const lines = new Set([...g.getClientRects()].map((q) => Math.round(q.top)));
            if (lines.size > 1) out.add(`broken word "${m[0]}": ${name(e)}`);
          }
        }
      }
    }
  }
  // words on words: badges sit on pictures, never on writing
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 4 && a.e.closest('.scroll') === b.e.closest('.scroll')) out.add(`on each other: ${name(a.e)} and ${name(b.e)}`);
    }
  }
  return [...out];
}

/** For a picture of the screen, the pictures on it have to be in. */
export const PICTURES = `await Promise.race([new Promise((r) => setTimeout(r, 3000)), (async () => {
  while ([...document.querySelectorAll('svg.fig image:not([href])')].some((i) => i.closest('svg').checkVisibility())) await new Promise((r) => setTimeout(r, 50));
  await Promise.allSettled([...new Set([...document.querySelectorAll('svg.fig image[href]')].map((i) => i.getAttribute('href')))].map((src) => Object.assign(new Image(), { src }).decode()));
  await Promise.allSettled([...document.querySelectorAll('#meta img, .panel:not(.hidden) img')].map((i) => i.decode()));
  await new Promise((r) => setTimeout(r, 120));
})()]);`;

/** Turns the cards that lie face down, as far as the player may; true when there were any. */
export const TURN = `(async () => {
  const down = [...document.querySelectorAll('#meta .m-layer:not(.leaving) .m-deal.open .m-flip:not(.up)')];
  for (const e of down) e.click();
  if (down.length) await new Promise((r) => setTimeout(r, 600));
  return down.length > 0;
})()`;

/** Both frames of a fit, the animations, and the layers that were leaving. */
export const settle = (pictures) => `(async () => { const f = () => new Promise(requestAnimationFrame); await new Promise((r) => setTimeout(r, 170)); await f(); await f();
  await Promise.race([Promise.allSettled(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((r) => setTimeout(r, 800))]); await f(); ${pictures ? PICTURES : ''} })()`;

/** What was found, one line for the same finding in several languages; and the exit code. */
export function report(found, measured, sizes, langs) {
  const by = new Map();
  for (const { size, lang, view, line } of found) {
    const key = `${size} ${view}: ${line}`;
    by.set(key, [...(by.get(key) ?? []), lang]);
  }
  for (const [key, at] of [...by].sort()) console.log(`${key}  [${at.join(' ')}]`);
  console.log(`${measured} views measured (${sizes} sizes, ${langs} languages): ${found.length} findings`);
  process.exitCode = found.length ? 1 : 0;
}

/** `--name value` of the command line. */
export const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : process.argv[i + 1];
};
export const list = (name, or) => arg(name, or).split(',').filter(Boolean);
