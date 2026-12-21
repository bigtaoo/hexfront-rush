// The store's pictures and the trailer, made from the built game (D322). Nothing is uploaded: the
// files land in store/ and a person puts them up on the console.
//
//   npm run build
//   node scripts/storeShots.mjs [--dist dist] [--out store] [--seed 3] [--port 5340] [--cdp 9412]
//                               [--lang en] [--only shots|trailer] [--keep-frames]
//
// One quick match, the same every time: the build is served on 127.0.0.1, where the dev switches
// work (dev.ts), and opened with ?seed=<seed>&autoplay, so the map, both sides' AI and every card
// are the seed's, and both sides play themselves. The game's own clock is stopped and the page is
// stepped one tick (1/30 s) a frame from here, so a tick is always the same picture.
//
// First a scouting pass plays the match out and notes its moments: the opening, the busiest
// clash, a healer's cast, a breaker's ram on a building, the end. A seed whose match blue (the
// player's side) loses, or where blue has no healer cast or no ram, is passed over for the next one (each tried seed is printed). Then each layout
// (landscape 1920x1080, portrait 1080x1920) is opened afresh and stepped to those ticks, the camera
// sent to each moment a second and a half before it: opening, front, healer, breaker, result, and
// the codex with every entry lit. Last, the trailer: about 25 s of the same match in landscape at
// 30 frames a second (the intro, the clash, the cast, the ram, the end and the result screen),
// put together by ffmpeg with the battle music under it. Without ffmpeg on the PATH the frames stay
// where they are and the script says so.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Cdp, sleep } from './cdp.mjs';
import { SlowServer } from './slowServe.mjs';
import { PAGE_KIT, unitKeys } from './storePage.mjs';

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
const OUT = resolve(args.out ?? 'store');
const FIRST_SEED = Number(args.seed ?? 3);
const SEEDS_TRIED = 24;
const PORT = Number(args.port ?? 5340);
const CDP_PORT = Number(args.cdp ?? 9412);
const LANG = args.lang ?? 'en';
/** Each layout: CSS size and density (the pictures are the product of the two). */
const LAYOUTS = [
  { name: 'landscape', w: 1024, h: 576, dpr: 1.875, mobile: false },
  { name: 'portrait', w: 432, h: 768, dpr: 2.5, mobile: true },
];
/** The trailer's clips around each moment, in ticks before and after it. */
const CLIPS = { intro: [0, 140], front: [60, 90], heal: [45, 75], ram: [60, 90], end: [120, 60] };
const RESULT_MS = 3200;
const FPS = 30;
const JPEG_Q = 90;
const SHOT_Q = 92;

/** The save the page opens on: the tutorial done, the hints seen, the codex as a player of a few
 *  weeks has it. */
function seedSave() {
  const units = Object.fromEntries([...unitKeys(), 'guard'].map((k, i) => [k, 6 + ((i * 7) % 23)]));
  const builds = { base: 31, mine: 64, tower: 22, barracks: 57, mystery: 18 };
  const events = { chest: 9, hoard: 4, camp: 6, warband: 3 };
  // every hint already seen (hints.ts): its line would sit over the field in the pictures
  return { tutorialDone: true, lang: LANG, hints: 0xff, metaV: 1, codex: { units, builds, events }, calm: false };
}

/** A fresh page in layout `lay`, at the menu with every atlas page in and the clock stopped. */
async function openPage(chrome, server, lay, seed) {
  await chrome.viewport(lay.w, lay.h, lay.dpr, lay.mobile);
  await chrome.goto(`http://127.0.0.1:${PORT}/?seed=${seed}&autoplay&lang=${LANG}`);
  await chrome.until(`!!(window.Hexfront && window.Hexfront.game && window.Hexfront.game.state === 'menu')`, 60_000, 200);
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && server.log.filter((e) => /atlas-2/.test(e.path) && e.end >= 0).length === 0) await sleep(100);
  await chrome.eval(PAGE_KIT(unitKeys().indexOf('healer')));
  await chrome.until('window.__shop.artIn()', 30_000, 200);
  await chrome.eval('window.__shop.freeze()');
}

/** The scouting pass: the match's moments, or null when blue (the player's side) does not win it
 *  or has no healer cast or no ram of its own: the trailer ends on the result screen. */
async function scout(chrome, server, seed) {
  await openPage(chrome, server, LAYOUTS[0], seed);
  const m = await chrome.eval('window.__shop.scout()');
  return m.heal && m.ram && m.winner === 1 ? m : null;
}

/** The ticks to stop at, in order, with what each is for and where the camera goes. */
function plan(m) {
  return [
    { name: 'opening', tick: m.opening, at: null },
    { name: 'front', tick: m.front.tick, at: m.front },
    { name: 'healer', tick: m.heal.tick + 3, at: m.heal },
    { name: 'breaker', tick: m.ram.tick + 2, at: m.ram },
  ].sort((a, b) => a.tick - b.tick);
}

/** A picture as JPEG: a 1920x1080 board is ~3 MB as PNG and ~0.5 MB at this quality, with
 *  no difference to see on the store page. */
async function save(chrome, file) {
  const { data } = await chrome.send('Page.captureScreenshot', { format: 'jpeg', quality: SHOT_Q });
  writeFileSync(file, Buffer.from(data, 'base64'));
  return file;
}

/** One layout's six pictures. */
async function shoot(chrome, server, lay, seed, m, made) {
  await openPage(chrome, server, lay, seed);
  await chrome.eval('window.__shop.begin()');
  for (const s of plan(m)) {
    await chrome.eval(`window.__shop.toTick(${s.tick}, ${JSON.stringify(s.at)})`);
    made.push(await save(chrome, join(OUT, `${lay.name}-${s.name}.jpg`)));
  }
  await chrome.eval('window.__shop.toEnd()');
  await sleep(RESULT_MS);
  await chrome.eval('window.__shop.frames(4)');
  made.push(await save(chrome, join(OUT, `${lay.name}-result.jpg`)));
  await chrome.eval('window.__shop.codex()');
  await sleep(900);
  await chrome.eval('window.__shop.frames(4)');
  made.push(await save(chrome, join(OUT, `${lay.name}-codex.jpg`)));
}

/** The trailer's frames: each clip stepped a tick a frame; the result screen at the wall clock. */
async function trailerFrames(chrome, server, seed, m, dir) {
  const lay = LAYOUTS[0];
  await openPage(chrome, server, lay, seed);
  await chrome.eval('window.__shop.begin()');
  const want = [
    { from: 0, to: CLIPS.intro[1], at: null },
    { from: m.front.tick - CLIPS.front[0], to: m.front.tick + CLIPS.front[1], at: m.front },
    { from: m.heal.tick - CLIPS.heal[0], to: m.heal.tick + CLIPS.heal[1], at: m.heal },
    { from: m.ram.tick - CLIPS.ram[0], to: m.ram.tick + CLIPS.ram[1], at: m.ram },
    { from: m.end - CLIPS.end[0], to: m.end, at: m.endAt },
  ].sort((a, b) => a.from - b.from);
  // clips that overlap run on as one
  const clips = [];
  for (const c of want) {
    const last = clips.at(-1);
    if (last && c.from <= last.to + 15) last.to = Math.max(last.to, c.to);
    else clips.push({ ...c });
  }
  const list = [];
  let n = 0;
  for (const c of clips) {
    await chrome.eval(`window.__shop.toTick(${Math.max(0, c.from)}, ${JSON.stringify(c.at)}, ${c.at ? 0 : -1})`);
    for (let t = Math.max(0, c.from); t < c.to; t++) {
      const f = join(dir, `f${String(++n).padStart(5, '0')}.jpg`);
      const { data } = await chrome.send('Page.captureScreenshot', { format: 'jpeg', quality: JPEG_Q });
      writeFileSync(f, Buffer.from(data, 'base64'));
      list.push([f, 1 / FPS]);
      const going = await chrome.eval('window.__shop.tickOnce()');
      if (!going) break;
    }
    const at = await chrome.eval('[window.Hexfront.game.eng.tick, window.Hexfront.game.state]');
    console.log(`clip ${c.from}-${c.to}: frames to ${n}, ended at tick ${at[0]} (${at[1]})`);
  }
  await chrome.eval('window.__shop.toEnd()');
  const t0 = Date.now();
  let last = t0;
  while (Date.now() - t0 < RESULT_MS) {
    const f = join(dir, `f${String(++n).padStart(5, '0')}.jpg`);
    await chrome.eval('window.__shop.frames(1)');
    const { data } = await chrome.send('Page.captureScreenshot', { format: 'jpeg', quality: JPEG_Q });
    writeFileSync(f, Buffer.from(data, 'base64'));
    const now = Date.now();
    if (list.length) list.at(-1)[1] = list.at(-1)[1] || (now - last) / 1000;
    list.push([f, 0]);
    last = now;
  }
  list.at(-1)[1] = 1 / FPS;
  return list;
}

function haveFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-hide_banner', '-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** The frames into one landscape MP4 (H.264, not fragmented, moov first), the battle music under it. */
function encode(list, dir, file) {
  const concat = join(dir, 'frames.txt');
  const lines = list.flatMap(([f, d]) => [`file '${f.replace(/\\/g, '/')}'`, `duration ${d.toFixed(4)}`]);
  lines.push(`file '${list.at(-1)[0].replace(/\\/g, '/')}'`);
  writeFileSync(concat, lines.join('\n') + '\n');
  const total = list.reduce((s, [, d]) => s + d, 0);
  const music = resolve(DIST, 'music/battle.mp3');
  const fade = Math.max(0, total - 0.7).toFixed(2);
  const vf = `fps=${FPS},scale=1920:1080:flags=lanczos,format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=${fade}:d=0.7`;
  const audio = existsSync(music)
    ? ['-i', music, '-map', '0:v', '-map', '1:a', '-af', `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 1.8).toFixed(2)}:d=1.8`, '-c:a', 'aac', '-b:a', '160k', '-shortest']
    : [];
  execFileSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', concat, ...audio, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high', '-r', String(FPS), '-t', total.toFixed(2), '-movflags', '+faststart', file],
    { stdio: 'inherit' },
  );
  return total;
}

async function main() {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error(`no build in ${DIST} (npm run build first)`);
  mkdirSync(OUT, { recursive: true });
  const server = await new SlowServer(DIST).listen(PORT);
  const chrome = new Cdp(CDP_PORT, join(tmpdir(), `hf-store-${CDP_PORT}`), [1280, 720]);
  const made = [];
  try {
    await chrome.open();
    await chrome.send('Network.enable');
    // the page's own errors: a frame that throws is recovered, and four of them reload the page
    chrome.on('Runtime.consoleAPICalled', (e) => {
      if (e.type === 'error') console.error('page:', e.args.map((a) => a.description ?? a.value).join(' '));
    });
    chrome.on('Runtime.exceptionThrown', (e) => console.error('page:', e.exceptionDetails.exception?.description ?? e.exceptionDetails.text));
    await chrome.beforeLoad(`try { localStorage.setItem('hexfront_save', ${JSON.stringify(JSON.stringify(seedSave()))}); } catch (e) {}`);
    let seed = FIRST_SEED;
    let m = null;
    for (; seed < FIRST_SEED + SEEDS_TRIED && !m; seed++) {
      m = await scout(chrome, server, seed);
      console.log(`seed ${seed}: ${m ? `opening ${m.opening}, front ${m.front.tick}, heal ${m.heal.tick}, ram ${m.ram.tick}, end ${m.end} (${m.winner === 1 ? 'blue' : 'red'} wins)` : 'blue loses, or has no healer cast or no ram, next'}`);
    }
    if (!m) throw new Error('no seed where blue wins with a healer cast and a ram');
    seed--;
    writeFileSync(join(OUT, 'moments.json'), JSON.stringify({ seed, lang: LANG, ...m }, null, 1) + '\n');
    if (args.only !== 'trailer') for (const lay of LAYOUTS) await shoot(chrome, server, lay, seed, m, made);
    if (args.only !== 'shots') {
      const dir = join(tmpdir(), 'hf-store-frames');
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      const list = await trailerFrames(chrome, server, seed, m, dir);
      if (haveFfmpeg()) {
        const file = join(OUT, 'trailer.mp4');
        const secs = encode(list, dir, file);
        made.push(file);
        console.log(`trailer: ${list.length} frames, ${secs.toFixed(1)} s`);
        if (!args['keep-frames']) rmSync(dir, { recursive: true, force: true });
      } else console.log(`no ffmpeg on the PATH: the trailer's ${list.length} frames are in ${dir} (frames.txt is not written; 30 fps, the last ${Math.round(RESULT_MS / 1000)} s at the wall clock)`);
    }
  } finally {
    await chrome.close();
    await server.close();
  }
  for (const f of made) console.log(`${f}  ${Math.round(statSync(f).size / 1024)} KB`);
}

await main();
