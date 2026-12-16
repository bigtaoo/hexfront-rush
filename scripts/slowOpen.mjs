// The first open on a slow line, measured (D323): a built game (dist/) served through slowServe.mjs
// on a fresh port (a new origin: nothing cached, nothing saved), opened in a fresh headless Chrome
// (cdp.mjs), and every 100 ms the page notes what its loading screen says (#loading .pct) and
// whether "Play" (#playBtn) can be clicked: shown, and nothing over its middle.
//
//   node scripts/slowOpen.mjs --dist dist [--kbps 1500] [--rtt 150] [--port 5334] [--cdp 9411]
//                             [--save returning|first] [--quality 2] [--runs 3] [--json out.json]
//
// --save returning seeds a save that has done the tutorial, so the open ends at the menu and its
// "Play"; first opens with nothing saved, as a new player does, and the open ends when the loading
// screen goes and the tutorial's match is up (it waits for the tutorial's troops' atlas page too).
// --quality 2 saves the battery saver, which loads the half-size atlas pages (as a phone short of
// memory does). Each run takes the next port and its own profile; ports in use are skipped.

import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { Cdp, sleep } from './cdp.mjs';
import { SlowServer } from './slowServe.mjs';

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split(/\s*--/)
    .filter(Boolean)
    .map((a) => {
      const [k, ...v] = a.split(/\s+/);
      return [k, v.join(' ') || 'true'];
    }),
);
const DIST = resolve(args.dist ?? 'dist');
const KBPS = Number(args.kbps ?? 1500);
const RTT = Number(args.rtt ?? 150);
const SAVE = args.save ?? 'returning';
const RUNS = Number(args.runs ?? 1);
const CDP_PORT = Number(args.cdp ?? 9411);
const TIMEOUT_MS = Number(args.timeout ?? 180) * 1000;

/** What the page notes every 100 ms: [ms since navigation, the bar's text, loading shown, Play clickable]. */
const PROBE = `(() => {
  const seed = ${JSON.stringify(SAVE === 'returning' ? { tutorialDone: true, ...(args.quality ? { quality: Number(args.quality) } : {}) } : args.quality ? { quality: Number(args.quality) } : null)};
  if (seed) try { localStorage.setItem('hexfront_save', JSON.stringify(seed)); } catch (e) {}
  const out = (window.__open = []);
  const shown = (el) => { if (!el || !el.isConnected) return false; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01; };
  setInterval(() => {
    const L = document.getElementById('loading');
    const ls = shown(L);
    const b = document.getElementById('playBtn');
    let play = false;
    if (b && shown(b)) {
      const r = b.getBoundingClientRect();
      const e = r.width > 0 ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
      play = !!e && (e === b || b.contains(e));
    }
    const pct = L && L.querySelector('.pct') ? L.querySelector('.pct').textContent : '';
    out.push([Math.round(performance.now()), pct, ls ? 1 : 0, play ? 1 : 0, !!document.getElementById('game')]);
  }, 100);
})();`;

function portFree(port) {
  return new Promise((ok) => {
    const s = createServer();
    s.once('error', () => ok(false));
    s.listen(port, '127.0.0.1', () => s.close(() => ok(true)));
  });
}

async function freePort(from) {
  for (let p = from; p < from + 200; p++) if (await portFree(p)) return p;
  throw new Error(`no free port from ${from}`);
}

/** One open on a fresh origin and a fresh browser. */
async function openOnce(port, run) {
  const server = await new SlowServer(DIST, KBPS, RTT).listen(port);
  const chrome = new Cdp(CDP_PORT, join(tmpdir(), `hf-slowopen-${CDP_PORT}-${process.pid}-${run}`));
  try {
    await chrome.open();
    await chrome.send('Network.enable');
    await chrome.send('Network.setCacheDisabled', { cacheDisabled: false });
    await chrome.beforeLoad(PROBE);
    const sent = server.now();
    void chrome.send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    const done = SAVE === 'returning' ? 'p[3]' : '!p[2] && p[4] && performance.now() > 1000';
    await chrome.until(`(() => { const p = (window.__open || []).at(-1); return !!p && (${done}); })()`, TIMEOUT_MS, 200);
    // the atlas pages the menu does not wait for keep coming in behind it: wait for them too
    const atlases = () => server.log.filter((e) => /atlas-\d/.test(e.path));
    const end = Date.now() + TIMEOUT_MS;
    while (Date.now() < end && (atlases().length < 3 || atlases().some((e) => e.end < 0))) await sleep(200);
    const samples = await chrome.eval('window.__open');
    const at = samples.find((p) => (SAVE === 'returning' ? p[3] : !p[2] && p[4] && p[0] > 1000));
    const pctAt = (ms) => samples.filter((p) => p[0] <= ms).at(-1)?.[1] ?? '';
    const reqs = server.log.map((e) => ({ path: e.path.replace(/-[\w-]{8}\.(\w+)$/, '.$1'), start: e.start - sent, end: e.end < 0 ? -1 : e.end - sent, kb: Math.round(e.bytes / 1024) }));
    return { ready: at ? at[0] : -1, pct: [1000, 2000, 4000, 6000, 8000, 10000, 15000].map((t) => [t, pctAt(t)]), reqs, total: Math.round(server.log.reduce((s, e) => s + e.bytes, 0) / 1024) };
  } finally {
    await chrome.close();
    await server.close();
  }
}

async function main() {
  const results = [];
  let port = Number(args.port ?? 5334);
  for (let run = 0; run < RUNS; run++) {
    port = await freePort(port);
    const r = await openOnce(port, run);
    results.push(r);
    console.log(`run ${run + 1} (port ${port}): ${SAVE === 'returning' ? 'Play clickable' : 'tutorial up'} at ${(r.ready / 1000).toFixed(2)} s, ${r.total} KB over the line`);
    console.log(`  bar: ${r.pct.map(([t, p]) => `${t / 1000}s ${p}`).join(' · ')}`);
    for (const q of r.reqs.filter((q) => q.kb >= 20 || /atlas|index|boot/.test(q.path)))
      console.log(`  ${q.path.padEnd(34)} ${String(q.kb).padStart(5)} KB  ${(q.start / 1000).toFixed(2)}–${q.end < 0 ? '…' : (q.end / 1000).toFixed(2)} s`);
    port++;
  }
  const ready = results.map((r) => r.ready).filter((t) => t >= 0);
  if (ready.length) console.log(`median ${(ready.sort((a, b) => a - b)[Math.floor(ready.length / 2)] / 1000).toFixed(2)} s over ${ready.length} run(s)`);
  if (args.json) writeFileSync(args.json, JSON.stringify({ dist: DIST, kbps: KBPS, rtt: RTT, save: SAVE, results }, null, 1));
}

await main();
