// `node --import ./scripts/tsResolve.mjs scripts/luckTune.ts <stage id> [n]`: what the player's
// luck (D169, sim/rules.ts LUCK) is worth on one campaign stage. The stand-in (scripts/campaign.ts)
// plays the stage on n maps at each luck tier, and once more with no luck and the loss-streak
// relief at its full RELIEF_MAX steps (campaignUi.ts) for scale: luck is the quiet hand, so its
// top tier is meant to stay under what the relief, which the player is told about, gives.
// One line per stage, for running stages side by side: win rate and median match length per column.
//   PROXY='{"skill":2}'   a weaker stand-in, as for npm run campaign
//   LUCKSET='{"mineStep":[0,0,0,1]}'  try other LUCK numbers (rules.ts) without editing them
//   COLS='-1,1,3'          only these tiers (and the relief column with RX=1)
//   LOADOUT=units=130 LOADOUT_VS=units=120   what the stand-in and the rival bring (lab/loadoutArg.ts):
//                          the stand-in's joined to the stage's own as in the game, the rival's under its

import { stageAt, stageLabel } from '../src/app/campaign';
import { joinSide } from '../src/app/meta/core/sides';
import { sideSetup } from '../src/sim/setup';
import { LUCK, TEAM_BLUE, TEAM_NONE } from '../src/sim/rules';
import { playBalanceMatch } from './balanceMatch';
import { envSides, sayLoadouts } from './lab/loadoutArg';

/** campaignUi.ts RELIEF_STEP x RELIEF_MAX, the full relief (that module pulls in the renderer). */
const RELIEF_FULL = 0.08 * 3;
const PROXY = JSON.parse(process.env.PROXY ?? '{}');
const grown = envSides();
Object.assign(LUCK, JSON.parse(process.env.LUCKSET ?? '{}'));
const [idArg, nArg] = process.argv.slice(2);
const id = Number(idArg ?? 10), n = Number(nArg ?? 48);
const st = stageAt(id);
const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[xs.length >> 1] ?? 0;

const column = (luck: number, relief: number) => {
  let wins = 0;
  const secs: number[] = [];
  const income = Math.round(sideSetup(st.rival).income * (1 - relief));
  for (let i = 0; i < n; i++) {
    const seed = i === 0 ? st.seed : (st.seed * 7 + i * 7919) >>> 0;
    const m = playBalanceMatch(seed, { blue: { skill: 3, ...PROXY, ...joinSide(st.you, grown.a), luck }, red: { ...grown.b, ...st.rival, income }, siege: st.siege, limit: st.limit });
    if (m.winner === TEAM_BLUE || (m.winner === TEAM_NONE && m.reason === 'time')) wins++;
    secs.push(m.secs);
  }
  return { pct: Math.round((100 * wins) / n), secs: median(secs) };
};

sayLoadouts();
const tiers = (process.env.COLS ?? '-1,0,1,2,3').split(',').map(Number);
const cols: [string, ReturnType<typeof column>][] = tiers.map((t) => [t < 0 ? 'L-' : `L${t}`, column(t, 0)]);
if (!process.env.COLS || process.env.RX) cols.push(['RX', column(-1, RELIEF_FULL)]);
console.log(`${stageLabel(id).padEnd(5)} ${String(id).padStart(2)} ` + cols.map(([k, c]) => `${k} ${String(c.pct).padStart(3)}% ${String(c.secs).padStart(4)}s`).join('  '));
