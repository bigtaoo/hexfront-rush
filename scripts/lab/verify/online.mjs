// Two browsers in one online match (META-FIX-PLAN.md 2.10, point 6): one with a save that has
// everything, one with an untouched one. Every tick's hash of both sides is kept and compared, and
// the relay's own log is searched for DESYNC. The match is played by the player of player.mjs on
// both sides, at the relay's own pace (a match takes its minutes). One link is cut on the way.
//
// Ends with 1 when the two sides differ in one tick, when fewer than a minute of ticks was compared,
// or when the relay said DESYNC (D710).
//
//   node scripts/lab/verify/online.mjs [--root=<dist>] [--full=<full.json>] [--out=<folder>]
//     [--relay=] [--a=] [--b=] [--cut=1]

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep } from '../../cdp.mjs';
import { Run, arg, freePort } from './run.mjs';
import { Walk } from './walk.mjs';

const run = new Run('online'), { out, root } = run;
const relayPort = Number(arg('relay', 0)) || (await freePort());
const full = run.full();
const relay = spawn(process.execPath, [fileURLToPath(new URL('../../../server/relay.ts', import.meta.url)), String(relayPort)], { env: { ...process.env, REPLAY_DIR: join(out, 'replays') } });
let log = '';
for (const s of [relay.stdout, relay.stderr]) s.on('data', (d) => (log += d));

const plain = structuredClone(full);
// the other side has only learnt to play: nothing of the meta game is in its save
for (const k of ['meta', 'metaV', 'hard', 'codex']) delete plain[k];
plain.stages = [];
plain.wins = 0;
const a = await new Walk({ name: 'online-a', port: Number(arg('a', 0)), root, out, save: full }).open();
const b = await new Walk({ name: 'online-b', port: Number(arg('b', 0)), root, out, save: plain }).open();

/** Keeps the hash after every tick of an online match. */
const HASHES = `(() => { const g = Hexfront.game, loop = g.loop, step = loop.simStep; window.HASHES = [];
  loop.simStep = function (...x) { const r = step.apply(this, x); if (g.mode === 'online') HASHES[g.eng.tick] = g.eng.hash() >>> 0; return r; }; })()`;

try {
  for (const w of [a, b]) {
    await w.load(`?lang=zh&server=ws://localhost:${relayPort}`);
    await w.eval(HASHES);
    w.note('page', { power: await w.eval('Hexfront.game.hub.power()'), welcomed: await w.eval('Hexfront.game.meta.home.stack.top?.id ?? null') });
    await w.eval('Hexfront.game.meta.home.stack.closeAll()');
    await sleep(800);
    // through the page: the adventure page's own card
    await w.tap('[data-page="adventure"], .m-tab', '');
    await w.shot('adventure');
    await w.eval('Hexfront.game.online.open()');
    await sleep(600);
  }
  await a.tap('#createBtn');
  await a.until('/^[A-Z0-9]{4}$/.test(document.querySelector("#roomCode").textContent.trim())');
  const code = await a.eval('document.querySelector("#roomCode").textContent.trim()');
  await a.shot('room');
  await b.eval(`document.querySelector('#codeIn').value = ${JSON.stringify(code)}`);
  await b.tap('#joinBtn');
  await Promise.all([a, b].map((w) => w.until('Hexfront.game.state === "match" && Hexfront.game.mode === "online"')));
  const configs = await Promise.all([a, b].map((w) => w.eval('JSON.stringify(Hexfront.game.eng.config)')));
  a.note('config', { same: configs[0] === configs[1], config: configs[0] });
  // two players of unlike skill, so that the match ends
  const plays = [a.match({ online: true, every: 6 }), b.match({ online: true, every: 25, skill: 0.6 })];
  if (arg('cut', '1') === '1') {
    await sleep(40000);
    await b.eval('Hexfront.game.online.client.ws.close()');
    b.note('link cut', { tick: await b.eval('Hexfront.game.eng.tick') });
    await sleep(6000);
    b.note('link after', { phase: await b.eval('Hexfront.game.online.phase'), state: await b.eval('Hexfront.game.online.client?.state'), tick: await b.eval('Hexfront.game.eng.tick') });
  }
  await a.shot('match');
  await b.shot('match');
  const [ra, rb] = await Promise.all(plays);
  a.note('over', ra);
  b.note('over', rb);
  const [ha, hb] = await Promise.all([a, b].map((w) => w.eval('HASHES')));
  const n = Math.min(ha.length, hb.length);
  let both = 0;
  const differ = [];
  for (let t = 1; t < n; t++) {
    if (ha[t] == null || hb[t] == null) continue;
    both++;
    if (ha[t] !== hb[t]) differ.push(t);
  }
  a.note('hashes', { ticks: [ha.length - 1, hb.length - 1], both, differ: differ.length, first: differ[0] ?? null, last: [ha.at(-1), hb.at(-1)] });
  if (differ.length) run.fault('hashes', `${differ.length} of ${both} ticks differ, the first at ${differ[0]}`);
  if (both < 600) run.fault('hashes', `only ${both} ticks to compare`);
  if (configs[0] !== configs[1]) run.fault('config', 'the two sides started with different ones');
  writeFileSync(join(out, 'hashes.json'), JSON.stringify([ha, hb]));
  await sleep(2500);
  await a.shot('result');
  await b.shot('result');
} catch (e) {
  a.note('stopped', { error: String(e) });
  for (const w of [a, b]) await w.shot('stopped').catch(() => {});
  run.fault('the match', `stopped: ${e}`);
} finally {
  for (const w of [a, b]) for (const e of w.errors) run.fault(`page error, ${w.name}`, e.slice(0, 300));
  await a.close();
  await b.close();
  relay.kill();
  writeFileSync(join(out, 'relay.log'), log);
  console.log(`relay log: ${log.split('\n').length} lines, DESYNC ${(log.match(/DESYNC/g) ?? []).length}\n${log}`);
}
if (/DESYNC/.test(log)) run.fault('relay', 'DESYNC in its log');
run.end();
