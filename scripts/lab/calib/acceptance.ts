// The acceptance lines as cases (META-PLAN.md 7.3): two sides whose power by a formula is equal,
// 5% apart or 20% apart, each out of a way to grow drawn for it, so that a formula with a wrong
// weight anywhere shows. `at` is the weaker side's power over the standard one.

import { createHash } from 'node:crypto';
import { SKIRMISH } from '../../../src/app/campaign';
import { Prng } from '../../../src/sim/prng';
import { BUILDS, GROWN, sideOf, type Build, type Formula } from './builds';
import { checked, type Side } from '../loadoutArg';
import { drawn, versus, type Case } from './calibCase';
import { LEAN, rivalOf } from './rivalTrial';

/** A formula's fingerprint: what it says of a few sides, and the lead they start with. A case kept for it is not another's. */
const print = (f: Formula, builds = BUILDS): string => createHash('sha1')
  .update(JSON.stringify([LEAN, ...Object.values(builds).flatMap((b) => [f(b(0.3)), f(b(0.9)), b(0.9).lead ?? 0]), f({ gold: 90, towers: 1, barracks: 2 })])).digest('hex').slice(0, 8);

const names = Object.keys(BUILDS);

/** Both sides from ways drawn at random, `ratio` apart, side a the stronger. */
const apart = (f: Formula, builds: Record<string, Build>, ratio: number, at: number, id: string): Case => {
  const kept = new Map<string, Side>();
  const side = (b: string, p: number): Side => {
    const key = b + p;
    if (!kept.has(key)) kept.set(key, checked(sideOf(f, builds[b]!, p)));
    return kept.get(key)!;
  };
  // a way that runs into the channel's 400% before it gets there is not one for this power
  const ways = Object.keys(builds).filter((n) => f(side(n, 1000 * at * ratio)) > 995 * at * ratio);
  return drawn(`power x${ratio} at ${at}`, `acc-${id}-${ratio}-${at}`, (i) => {
    const rng = new Prng(500 + i), a = ways[rng.int(ways.length)]!, b = ways[rng.int(ways.length)]!;
    return { a: side(a, 1000 * at * ratio), b: side(b, 1000 * at) };
  });
};

export const acceptance = (f: Formula): Case[] =>
  [1, 1.05, 1.2].flatMap((r) => [1.1, 1.5, 2].map((at) => apart(f, BUILDS, r, at, print(f))));

/** The same lines with breakthroughs and the banner among the ways to grow; `rules` as in grownSides.ts. */
export const acceptGrown = (f: Formula, rules: string): Case[] =>
  [1, 1.05, 1.2].flatMap((r) => [1.1, 1.5, 2].map((at) => apart(f, GROWN, r, at, `${rules}-${print(f, GROWN)}`)));

/** Each way to grow against plain troops of the same power. */
export const sources = (f: Formula, at: number): Case[] =>
  names.filter((n) => n !== 'troops').map((n) => versus(`${n} = troops at ${at}`, checked(sideOf(f, BUILDS[n]!, 1000 * at)), checked(sideOf(f, BUILDS.troops!, 1000 * at))));

/** A player's side against the rivals the generator makes, of each style, at one power. */
export const rivals = (f: Formula): Case[] => [0.95, 1, 1.3, 1.7, 2.1, 2.6, 3, 3.3].flatMap((at) => LEAN.map((_, style) =>
  drawn(`player v style ${style} at ${at}`, `riv2-${print(f)}-${style}-${at}`, (i) => ({
    a: checked(sideOf(f, BUILDS.player!, 1000 * Math.max(1, at))), b: checked(rivalOf(f, 1000 * at, style, 9000 + i)),
  }))));

/** Where the quick match's last difficulty changes its rival (commander/topRival.ts): the player who
 *  has just reached its power, against it as it stands and against the ones that take its place. */
export const topQuick = (f: Formula): Case[] => {
  const top = checked(SKIRMISH[SKIRMISH.length - 1]!), power = f(top), me = checked(sideOf(f, BUILDS.player!, power));
  return [versus(`player at ${Math.round(power)} v the last difficulty`, me, top), ...LEAN.map((_, style) =>
    drawn(`player at ${Math.round(power)} v style ${style}`, `top2-${print(f)}-${style}`, (i) => ({ a: me, b: checked(rivalOf(f, power, style, 9000 + i)) })))];
};
