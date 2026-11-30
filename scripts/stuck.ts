// Is anybody standing still who has somewhere to be? Runs headless AI-vs-AI matches and reports
// every troop that covers less than a fifth of a tile in eight seconds, sorted into the three
// reasons that is allowed to happen — swinging at something, braking at the muster line — and the
// one that is not. `npm run stuck -- 40` runs 40 seeds; the default is 20.
//
// It reads nothing but engine state, so the sim carries no instrumentation for it: what a troop
// was doing each tick is re-derived here from its target, its reach and its hold flag, exactly as
// updateUnits decides it. Written for D135; keep it, because a jam reads as "the AI is passive"
// and shows up nowhere else — not in the balance report, not in a golden hash.

import { dist, TICK_RATE } from '../src/sim/fixed';
import { Engine } from '../src/sim/engine';
import { hexDist } from '../src/sim/hex';
import { BASE_POS } from '../src/sim/map';
import { enemyOf, MAX_PLAY_TICKS, PHASE_END, PHASE_PLAY, UNITS } from '../src/sim/rules';

const WIN = 8 * TICK_RATE; // how long it has to stand still to count
const MOVED = 300;         // world units it must cover in that window (a tile is 1732 across)
const FIGHT = 30;          // ticks in reach over the window that make it a fight, not a jam

/** What a troop was doing on one tick, by the same three-way branch updateUnits takes. */
type Doing = 'fight' | 'chase' | 'muster' | 'march';

interface Rec { x: number; y: number; t: number; reported: boolean; moved: number; did: Record<Doing, number> }
interface Case {
  seed: number; x: number; y: number; secs: number; type: string; team: number; tgt: number; hadTgt: boolean;
  step: number; tile: number; obst: boolean; flow: number; nbFlow: string; distToFoe: number;
  moved: number; did: Record<Doing, number>;
}

const zero = (): Record<Doing, number> => ({ fight: 0, chase: 0, muster: 0, march: 0 });

function run(seed: number): Case[] {
  const e = new Engine({ seed, aiBlue: true, aiRed: true });
  const seen = new Map<number, Rec>();
  const out: Case[] = [];
  while (e.phase !== PHASE_END && e.tick < MAX_PLAY_TICKS + 400) {
    e.step(null);
    if (e.phase !== PHASE_PLAY) continue;
    const live = new Set<number>();
    for (const u of e.units) {
      if (!u.alive) continue;
      live.add(u.id);
      const def = UNITS[u.type];
      const tg = e.live(u.tgt);
      const doing: Doing = tg
        ? dist(tg.x - u.x, tg.y - u.y) <= def.range + Math.trunc(e.radiusOf(tg) / 2) ? 'fight' : 'chase'
        : u.hold ? 'muster' : 'march';
      let r = seen.get(u.id);
      if (!r) {
        seen.set(u.id, { x: u.x, y: u.y, t: e.tick, reported: false, moved: 0, did: zero() });
        continue;
      }
      r.did[doing]++;
      r.moved += dist(u.x - u.px, u.y - u.py);
      if (dist(u.x - r.x, u.y - r.y) > MOVED) {
        r = { x: u.x, y: u.y, t: e.tick, reported: false, moved: 0, did: zero() };
        seen.set(u.id, r);
        continue;
      }
      if (e.tick - r.t < WIN || r.reported) continue;
      r.reported = true;
      const cur = e.tileAt(u.x, u.y);
      const field = e.flow[enemyOf(u.team)]!;
      const foe = BASE_POS[enemyOf(u.team)]!;
      out.push({
        seed, x: u.x, y: u.y, secs: Math.round(e.elapsed() / TICK_RATE), type: u.type, team: u.team,
        tgt: u.tgt, hadTgt: !!tg, step: u.step, tile: u.tile,
        obst: !!(cur && cur.obst), flow: cur ? field[cur.i]! : -1,
        nbFlow: cur ? cur.nb.map((n) => `${field[n]}${e.tiles[n]!.obst ? '*' : ''}`).join(',') : '',
        distToFoe: cur ? hexDist(cur.c, cur.r, foe.c, foe.r) : -1,
        moved: r.moved, did: { ...r.did },
      });
    }
    for (const id of seen.keys()) if (!live.has(id)) seen.delete(id);
  }
  return out;
}

const arg = process.argv[2] ?? '20';
const n = Number(arg);
// A mistyped count must not read as a clean run: NaN would make the seed loop skip every match
// and the summary below print zero of everything, which is exactly the answer this script exists
// to give honestly.
if (!Number.isInteger(n) || n < 1) {
  console.error(`stuck: want a whole number of seeds, got "${arg}". Try: npm run stuck -- 40`);
  process.exit(2);
}
const all: Case[] = [];
for (let s = 1; s <= n; s++) all.push(...run(s));

// Judge by the whole window, not by the tick we happened to look on: a troop whose target died a
// moment ago spent the eight seconds shooting it, and that is the job, not a jam.
const fighting = all.filter((c) => c.did.fight >= FIGHT);
const musterOk = all.filter((c) => c.did.fight < FIGHT && c.did.muster > c.did.march);
const bad = all.filter((c) => c.did.fight < FIGHT && c.did.muster <= c.did.march);
console.log(`${n} matches: ${all.length} standing spells (>=8 s, <${MOVED} u of ground covered)`);
console.log(`  swinging at something (fine):        ${fighting.length}`);
console.log(`  braking at the muster line (fine):   ${musterOk.length}`);
console.log(`  STUCK (wants to walk, is not):       ${bad.length}`);
if (!bad.length) process.exit(0);

const by = (k: (c: Case) => string) => {
  const m: Record<string, number> = {};
  for (const c of bad) m[k(c)] = (m[k(c)] ?? 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([x, v]) => `${x}:${v}`).join(' ');
};
const med = (f: (c: Case) => number) => {
  const v = bad.map(f).sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 0;
};
console.log(`  by type:   ${by((c) => c.type)}`);
console.log(`  by target: ${by((c) => (c.tgt ? (c.hadTgt ? 'chasing' : 'dead-tgt') : 'no-tgt'))}`);
console.log(`  on rock:   ${by((c) => (c.obst ? 'yes' : 'no'))}`);
console.log(`  step:      ${by((c) => (c.step < 0 ? 'none' : c.step === c.tile ? 'own-tile' : 'set'))}`);
console.log(`  medians over the ${WIN} ticks: ground covered ${med((c) => c.moved)} u, of which spent chasing ${med((c) => c.did.chase)}, marching ${med((c) => c.did.march)}`);
console.log('  first 15:');
for (const c of bad.slice(0, 15)) {
  console.log(`    seed ${c.seed} @${c.x},${c.y} ${String(c.secs).padStart(4)}s ${c.type.padEnd(9)} team${c.team} tile${c.tile} step${c.step} tgt${c.tgt ? c.tgt + (c.hadTgt ? '' : '(dead)') : '-'} flow${c.flow} nb[${c.nbFlow}] foe@${c.distToFoe} moved${c.moved} fight${c.did.fight} chase${c.did.chase} muster${c.did.muster} march${c.did.march}`);
}
