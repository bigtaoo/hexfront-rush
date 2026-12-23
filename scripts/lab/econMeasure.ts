// Not part of `npm run econ` (about a minute; the command is below): the two facts of the real matches the economy's simulation stands on
// (econFacts.ts), read off AI-vs-AI matches on the campaign's maps: which troops a side fielded in a
// match (the kinds whose cards the match may drop) and how often a steady player gets the map
// events' star and beats the par. Run it again when the rules change what a match looks like.
//   N=2 node --import ./scripts/tsResolve.mjs scripts/lab/econMeasure.ts

import { eventsGoal, stageAt, STAGE_COUNT } from '../../src/app/campaign';
import { Engine } from '../../src/sim/engine';
import { TICK_RATE } from '../../src/sim/fixed';
import { PHASE_END, TEAM_BLUE, UNIT_KEYS, UNITS } from '../../src/sim/rules';

const N = Number(process.env.N) || 2;
const kinds = UNIT_KEYS.map(() => 0);
const perMatch: number[] = [];
const secs: number[] = [];
const rate = { games: 0, wins: 0, events: 0, par: 0 };

for (let id = 0; id < STAGE_COUNT; id++) {
  const st = stageAt(id);
  for (let i = 0; i < N; i++) {
    const seed = i === 0 ? st.seed : (st.seed * 7 + i * 7919) >>> 0;
    const e = new Engine({ seed, aiBlue: true, aiRed: true, blue: { skill: 3, ...st.you }, red: st.rival, siege: st.siege, limit: st.limit });
    const total = e.tiles.filter((t) => t.event).length;
    const seen = new Set<string>();
    let taken = 0;
    while (e.phase !== PHASE_END) {
      e.step(null);
      for (const ev of e.events) {
        if (ev.team !== TEAM_BLUE) continue;
        if (ev.type === 'spawn' && ev.unit) seen.add(ev.unit);
        if (ev.type === 'mapEvent') taken++;
      }
    }
    UNIT_KEYS.forEach((k, j) => { if (seen.has(k)) kinds[j]!++; });
    perMatch.push(seen.size);
    const s = Math.floor(e.elapsed() / TICK_RATE);
    secs.push(s);
    rate.games++;
    if (e.result?.winner !== TEAM_BLUE) continue;
    rate.wins++;
    if (eventsGoal(taken, total)) rate.events++;
    if (s <= st.par) rate.par++;
  }
}
const mid = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0;
console.log(`${rate.games} matches, blue won ${rate.wins}; median ${mid(secs)} s, ${mid(perMatch)} kinds fielded`);
UNIT_KEYS.forEach((k, j) => console.log(`${k.padEnd(9)} r${UNITS[k].rarity}  ${Math.round((100 * kinds[j]!) / rate.games)}%`));
console.log(`of the wins: events star ${Math.round((100 * rate.events) / rate.wins)}%, par star ${Math.round((100 * rate.par) / rate.wins)}%`);
