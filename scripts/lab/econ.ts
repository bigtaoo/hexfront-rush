// The economy's simulation (npm run econ): free, month-card and heavy-spending players, light and
// normal ones, over 90 days and many seeds, against the pace in META-PLAN.md 7.2. The numbers are
// the game's tables where they are filled and the proposals where not (econTables.ts); every
// assumption about the players is in econProfiles.ts, about the matches in econFacts.ts.
//
//   npm run econ                    curves, the comparison with 7.2, the books, the bad cases
//   npm run econ -- 100             that many seeds (40)
//   META_LEVEL=1 npm run econ       only what the first release has (1 to 5): before each release
//   npm run econ -- pace            only the comparison with 7.2, for every release
//   npm run econ -- days            every day's middle values; -- csv: every seed's every day
//   npm run econ -- tables          which numbers are the game's own and which proposals
//   DAYS=120, SKILL=0.95 (the player's own play as a factor on power), ECON_STEEP=5, UNSOLD=1 (a host without payments)

import { badCases } from './econChecks';
import { onceTable } from './econOnce';
import { SHORTCUTS } from './econProfiles';
import { books, csv, curves, pace, shortcuts, sources, speed } from './econReport';
import { BATCH, everybody, group, type Batch } from './econRuns';

const args = process.argv.slice(2);
const has = (w: string): boolean => args.includes(w);
const num = (v: string | undefined, d: number): number => (v !== undefined && Number.isFinite(Number(v)) ? Number(v) : d);
const batch: Batch = {
  ...BATCH, seeds: num(args.find((a) => /^\d+$/.test(a)), BATCH.seeds), days: num(process.env.DAYS, BATCH.days),
  release: num(process.env.META_LEVEL, 5), skill: num(process.env.SKILL, 1),
};
const say = (title: string, text: string): void => console.log(`\n## ${title}\n\n${text}`);

if (has('tables')) say('数值来源', sources());
else if (has('pace')) {
  for (let release = 1; release <= 5; release++) {
    const groups = everybody({ ...batch, release });
    say(`META_LEVEL ${release}`, `${pace(groups)}\n\n${speed(groups)}`);
  }
}
else {
  const groups = everybody(batch);
  if (has('csv')) console.log(csv(groups));
  else if (has('days')) console.log(curves(groups, Array.from({ length: batch.days }, (_, i) => i + 1)));
  else {
    console.log(`META_LEVEL ${batch.release}，${batch.days} 天，每种玩家 ${batch.seeds} 个种子；括号里是第 10 到第 90 百分位`);
    say('对照 META-PLAN.md 7.2（正常活跃）', pace(groups));
    say('付费快多少', speed(groups));
    say('曲线', curves(groups, [1, 3, 7, 14, 30, 60, 90, batch.days].filter((d, i, a) => a.indexOf(d) === i)));
    const free = groups.find((g) => g.activity.key === 'normal' && g.spender.key === 'free')!;
    say('来源和去处（每天）', books(free, ['crowns', 'gems', 'plans', 'card0', 'card1', 'card2', 'card3', 'medal'], [[1, 7], [8, 30], [31, batch.days]]));
    say('走捷径的玩家（免费）', shortcuts(free, SHORTCUTS.map((a) => group(batch, a, free.spender)), [[2, 7], [8, 30], [31, batch.days]]));
    say('一次性奖励', onceTable());
    say('坏情况', badCases(batch, groups));
  }
}
