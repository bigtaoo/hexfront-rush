// One recorded match, played headless to a tick, and what every troop is doing there: where it
// stands, the tile it walks to and the route beyond, its target, what the crowd pushed it by and
// whether it has stood stuck. The same answers the replay bar's overlay gives in the browser
// (src/app/replayBar.ts), as text, for whoever debugs a match from its recording.
//
//   npm run replay -- last                      the newest file in data/local-replays (the dev server's)
//   npm run replay -- <file | id>               a file (.json or .json.gz; a record, a bare replay or a
//                                               shelf document), or an id in data/local-replays
//     --tick N      stop at tick N (default: the end); --at 1:23 the same as a clock
//     --unit ID     that troop in full, with its trail over the last --trail ticks (default 90)
//     --every N     the trail's step (default 5)
//     --stuck       every troop that stood stuck at any time, with when and where
//     --team 1|2    only that side's troops in the table (1 blue, 2 red; also `blue`/`red`)
//     --json        the same as JSON
//
// A replay of another engine version is refused (exit 2) with the git command that finds the code
// it needs. One that differs from its own checkpoint hashes says from which tick (exit 3): what it
// shows from there is not what was played.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { DISK_DIR } from '../server/replayDisk.ts';
import { replayFromJson, versionNote } from '../src/app/replayFile';
import type { Engine } from '../src/sim/engine';
import { TICK_RATE } from '../src/sim/fixed';
import { runReplay } from '../src/sim/replay';
import { ENGINE_VERSION, TEAM_BLUE, TEAM_RED, UNITS } from '../src/sim/rules';
import type { Unit } from '../src/sim/types';
import { newProbe, StandWatch, unitPlan, type PushProbe } from '../src/sim/unitDebug';

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const has = (name: string): boolean => args.includes(`--${name}`);
const valued = new Set(['--tick', '--at', '--unit', '--trail', '--every', '--team']);
const target = args.find((a, i) => !a.startsWith('--') && !valued.has(args[i - 1] ?? ''));
if (!target) {
  console.log('usage: npm run replay -- <file | id | last> [--tick N | --at m:ss] [--unit ID] [--trail N] [--every N] [--stuck] [--team 1|2|blue|red] [--json]');
  process.exit(1);
}

function locate(t: string): string {
  const dir = resolve(DISK_DIR);
  if (t === 'last') {
    const files = existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')) : [];
    if (!files.length) throw new Error(`no recordings in ${dir}: play a match on the dev server first`);
    files.sort((a, b) => statSync(join(dir, b)).mtimeMs - statSync(join(dir, a)).mtimeMs);
    return join(dir, files[0]!);
  }
  if (existsSync(t)) return t;
  const id = join(dir, t.endsWith('.json') ? t : `${t}.json`);
  if (existsSync(id)) return id;
  throw new Error(`no such file or recording: ${t}`);
}

const file = locate(target);
const raw = readFileSync(file);
const doc = JSON.parse((file.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8')) as Record<string, unknown>;
const rep = replayFromJson(doc);
if (!rep) {
  console.error(`${file} holds no replay`);
  process.exit(1);
}
const meta = doc.kind === 'hexfront-replay' ? doc : null;
if (rep.v !== ENGINE_VERSION) {
  console.error(versionNote(rep.v));
  process.exit(2);
}

const clock = (t: number): string => {
  const s = Math.floor(t / TICK_RATE);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** A whole number flag, or the default when it is absent; anything else stops with why. */
const intFlag = (name: string, dflt: number): number => {
  const v = flag(name);
  if (v === undefined) return dflt;
  if (!/^-?\d+$/.test(v)) {
    console.error(`--${name} ${v}: not a whole number${name === 'tick' ? ' (a clock is --at m:ss)' : ''}`);
    process.exit(1);
  }
  return Number(v);
};
const atFlag = flag('at');
const atClock = atFlag?.match(/^(\d+):(\d\d)$/);
if (atFlag !== undefined && !atClock) {
  console.error(`--at ${atFlag}: not a clock like 1:23`);
  process.exit(1);
}
const want = atClock ? (Number(atClock[1]) * 60 + Number(atClock[2])) * TICK_RATE : intFlag('tick', rep.endTick);
const until = Math.max(0, Math.min(rep.endTick, want));
const unitId = intFlag('unit', 0);
const trailLen = intFlag('trail', 90);
const every = Math.max(1, intFlag('every', 5));
const teamFlag = flag('team');
const team = teamFlag === undefined ? -1 : ({ blue: TEAM_BLUE, red: TEAM_RED, [TEAM_BLUE]: TEAM_BLUE, [TEAM_RED]: TEAM_RED } as Record<string, number>)[teamFlag.toLowerCase()] ?? NaN;
if (Number.isNaN(team)) {
  console.error(`--team ${teamFlag}: 1 (blue) or 2 (red)`);
  process.exit(1);
}

const probe = newProbe();
const stand = new StandWatch();
const everStuck = new Map<number, { from: number; longest: number; x: number; y: number; type: string; team: number }>();
interface TrailPt { t: number; x: number; y: number; doing: string; step: string; got: string; stuck: number }
const trail: TrailPt[] = [];
let probeOn = false;

const tileName = (e: Engine, i: number): string => (i >= 0 && e.tiles[i] ? `${e.tiles[i]!.c},${e.tiles[i]!.r}` : '-');
const vec = (v?: [number, number]): string => (v ? `${v[0]},${v[1]}` : '-');
const pushOf = (e: Engine, u: Unit): PushProbe | undefined => (probe.tick === e.tick - 1 ? probe.push.get(u.id) : undefined);

const run = runReplay(
  rep,
  until,
  (e) => {
    stand.see(e);
    for (const u of e.units) {
      if (!u.alive) continue;
      const s = stand.stuckFor(u.id);
      if (!s) continue;
      const r = everStuck.get(u.id);
      if (!r) everStuck.set(u.id, { from: e.tick - s, longest: s, x: u.x, y: u.y, type: u.type, team: u.team });
      else if (s > r.longest) Object.assign(r, { longest: s, x: u.x, y: u.y });
    }
    if (unitId && e.tick > until - trailLen && (until - e.tick) % every === 0) {
      const u = e.units.find((x) => x.id === unitId && x.alive);
      if (u) {
        const p = unitPlan(e, u);
        trail.push({ t: e.tick, x: u.x, y: u.y, doing: p.doing + (p.standing ? '*' : ''), step: tileName(e, p.step), got: vec(pushOf(e, u)?.got), stuck: stand.stuckFor(u.id) });
      }
    }
  },
  {
    beforeStep(e) {
      if (!probeOn) {
        e.probe = probe;
        probeOn = true;
      }
    },
  },
);
const e = run.engine;

interface Row {
  id: number; type: string; team: number; x: number; y: number; tile: string; hp: number; doing: string; tgt: number; dist: number; reach: number;
  step: string; route: string[]; offGrid: boolean; hold: boolean; push: PushProbe | null; stuck: number;
}
const rowOf = (u: Unit): Row => {
  const p = unitPlan(e, u);
  return {
    id: u.id, type: u.type, team: u.team, x: u.x, y: u.y, tile: tileName(e, p.tile), hp: u.hp, doing: p.doing + (p.standing ? '*' : ''),
    tgt: p.tgt, dist: p.tgtDist, reach: p.reach, step: tileName(e, p.step), route: p.route.map((i) => tileName(e, i)), offGrid: p.offGrid,
    hold: !!u.hold, push: pushOf(e, u) ?? null, stuck: stand.stuckFor(u.id),
  };
};
const rows = e.units.filter((u) => u.alive && (team < 0 || u.team === team)).map(rowOf);
const sel = unitId ? e.units.find((u) => u.id === unitId) : undefined;
const hashes = run.firstBad >= 0 ? `DIVERGES at tick ${run.firstBad}: from there this is not what was played`
  : until === rep.endTick ? (run.ok ? 'every checkpoint and the final hash match' : 'checkpoints match, the FINAL HASH DIFFERS')
  : `every checkpoint up to here matches`;
const stuckList = [...everStuck.entries()].map(([id, s]) => ({ id, ...s }));

if (has('json')) {
  console.log(JSON.stringify({
    file, record: meta && { id: meta.id, mode: meta.mode, label: meta.label, end: meta.end, build: meta.build, team: meta.team },
    v: rep.v, tick: e.tick, endTick: rep.endTick, phase: e.phase, result: e.result, hashOk: run.firstBad < 0 && (until !== rep.endTick || run.ok), firstBad: run.firstBad,
    hash: e.hash(), units: rows, unit: sel ? { ...(sel.alive ? rowOf(sel) : { id: sel.id, dead: true }), trail } : null, stuck: has('stuck') ? stuckList : undefined,
  }, null, 1));
} else {
  console.log(`${file}`);
  if (meta) console.log(`record ${String(meta.id)}: ${String(meta.mode)} ${String(meta.label)}, ${String(meta.end)}, build ${String(meta.build)}, player team ${String(meta.team)}`);
  console.log(`engine v${rep.v}  tick ${e.tick}/${rep.endTick} (${clock(e.tick)}/${clock(rep.endTick)})  phase ${["intro", "play", "end"][e.phase] ?? e.phase}  result ${e.result ? `team ${e.result.winner} wins` : '-'}  hash ${e.hash()}`);
  console.log(`hashes: ${hashes}`);
  console.log(`\n${rows.length} troops alive${team >= 0 ? ` (team ${team})` : ''}; doing* = standing at the muster line on purpose; push = what it moved under the crowd last tick`);
  const pad = (s: string | number, n: number): string => String(s).padEnd(n);
  console.log(`${pad('id', 6)}${pad('type', 10)}${pad('tm', 3)}${pad('x,y', 14)}${pad('tile', 7)}${pad('hp', 5)}${pad('doing', 8)}${pad('tgt', 6)}${pad('step', 7)}${pad('route', 26)}${pad('push', 12)}note`);
  for (const r of rows) {
    const route = r.route.slice(0, 4).join(' ') + (r.route.length > 4 ? ` +${r.route.length - 4}` : '');
    const note = [r.offGrid ? 'OFF GRID' : '', r.stuck ? `STUCK ${r.stuck}t` : '', r.hold ? 'hold' : ''].filter(Boolean).join(' ');
    console.log(`${pad(r.id, 6)}${pad(r.type, 10)}${pad(r.team, 3)}${pad(`${r.x},${r.y}`, 14)}${pad(r.tile, 7)}${pad(r.hp, 5)}${pad(r.doing, 8)}${pad(r.tgt || '-', 6)}${pad(r.step, 7)}${pad(route || '-', 26)}${pad(vec(r.push?.got), 12)}${note}`);
  }
  if (unitId) {
    console.log(`\n#${unitId}:`);
    if (!sel) console.log('  never on the field by this tick');
    else if (!sel.alive) console.log(`  dead by tick ${e.tick}`);
    else {
      const r = rowOf(sel);
      console.log(`  ${r.type} team ${r.team} hp ${r.hp}/${sel.maxhp} speed ${UNITS[sel.type].speed}/tick  at ${r.x},${r.y} tile ${r.tile}${r.offGrid ? ' OFF GRID' : ''}`);
      console.log(`  doing ${r.doing}  target ${r.tgt || '-'} dist ${r.dist} reach ${r.reach}`);
      console.log(`  step ${r.step}  route ${r.route.join(' ') || '-'}`);
      console.log(`  push walk ${vec(r.push?.walk)}  raw ${vec(r.push?.raw)}  cap ${vec(r.push?.cap)}  got ${vec(r.push?.got)}`);
      if (r.stuck) console.log(`  STUCK for ${r.stuck} ticks`);
    }
    if (trail.length) {
      console.log(`  trail (every ${every} ticks): tick  x,y  doing  step  push-got  stuck`);
      for (const p of trail) console.log(`    ${pad(p.t, 6)}${pad(`${p.x},${p.y}`, 14)}${pad(p.doing, 8)}${pad(p.step, 7)}${pad(p.got, 12)}${p.stuck || ''}`);
    }
  }
  if (has('stuck')) {
    console.log(`\nstood stuck at some time up to tick ${e.tick}: ${stuckList.length}`);
    for (const s of stuckList) console.log(`  #${s.id} ${s.type} team ${s.team} from tick ${s.from} (${clock(s.from)}) for ${s.longest} ticks at most, at ${s.x},${s.y}`);
  }
}
process.exit(run.firstBad >= 0 || (until === rep.endTick && !run.ok) ? 3 : 0);
