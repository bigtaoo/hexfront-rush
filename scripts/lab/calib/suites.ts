// The lists of cases the calibration plays (calib.ts <suite>).

import { UNIT_KEYS } from '../../../src/sim/rules';
import { parseSide, units } from '../loadoutArg';
import { versus, type Case } from './calibCase';
import { acceptance, acceptGrown, rivals, sources, topQuick } from './acceptance';
import { factorCase } from './factorSides';
import { FORMULAS } from './formulas';
import { gifts } from './gifts';
import { HIGH, LOW, randomCase } from './drawnSides';
import { grownCase } from './grownSides';
import { mounts } from './mounts';
import { relicStack } from './relicStack';
import { RULES } from './rulesPrint';
import { stack } from './stack';

/** Everything at the last level the plan has: troops 15, buildings 30 (META-PLAN.md 5.1, 5.2), at
 *  the draft's percentages (troops +6% a level, barracks +1%) and at the ones to take their place. */
const REST = 'castle=190,income=112,tower=190,guard=200,gold=110,towers=2,barracks=1';
const TOP_DRAFT = 'hp=239,atk=184,' + REST;
const TOP = 'hp=179,atk=156,' + REST;

const short = (list: readonly string[]): Case[] => list.map((s) => versus(s, parseSide(s)));

export const SUITES: Record<string, () => Case[]> = {
  /** One field at a time against the standard side, at a few sizes each: what it is worth, and
   *  whether twice as much is worth twice as much. */
  fields: () => short([
    'units=106', 'units=112', 'units=125', 'units=150', 'hp=125', 'atk=125',
    'castle=130', 'castle=160', 'castle=200', 'income=106', 'income=112', 'income=125',
    'tower=130', 'tower=200', 'guard=130', 'guard=200', 'raze=120', 'raze=150',
    'gold=75', 'gold=90', 'gold=120', 'gold=180', 'towers=1', 'towers=2', 'barracks=0', 'barracks=1', 'barracks=2', 'barracks=3',
  ]),
  troops: () => UNIT_KEYS.map((k) => versus(k + '=160', parseSide(k + '=160'))),
  /** What the weights are fitted from (fit.ts). */
  random: () => [randomCase('low', LOW, 11), randomCase('high', HIGH, 23)],
  /** What the traits, the banner and the other relics' fields are fitted from (fitGrown.ts). */
  grown: () => [grownCase('low', 100, 31, RULES), grownCase('high', 170, 47, RULES)],
  /** What phase 5 and the relics raise, drawn at random at two sizes of player (fitFactors.ts). */
  factors: () => [factorCase(100, 61), factorCase(150, 83)],
  /** The banner against the standard side: its squads alone, and with the troop damage the relic
   *  gives on top (core/economy/relics.ts), percent. */
  banner: () => ([[1, 0], [10, 0], [10, 7]] as const).map(([lv, atk]) =>
    versus(`banner ${lv} atk +${atk} (${RULES})`, { relic: 1, relicLv: lv, ...(atk ? { unitAtk: UNIT_KEYS.map(() => 100 + atk) } : {}) })),
  /** The legendary troops' traits where there are such troops: both sides start with a legendary
   *  barracks, one with the trait. In a common match hardly one troop in 200 is a legendary. */
  legend: () => (['colossus', 'drake'] as const).map((k) =>
    versus(`${k} trait, legendary barracks (${RULES})`, { barracks: 3, trait: UNIT_KEYS.map((u) => (u === k ? 3 : 0)) }, { barracks: 3 })),
  /** The fields the other relics work through, each alone against the standard side at its last level. */
  relicfields: () => ['gold=120', 'gold=240', 'guard=200', 'raze=150', 'barracks=1', 'barracks=2', 'barracks=3'].map((t) => versus(t, parseSide(t))),
  /** The cup at levels 1, 3, 5 and 7 and the horn at 1 and 5, as they were first set, without `lead` (D543; `gifts` has them as they are): a little
   *  gold or a common barracks from the start costs matches, so a low level might be worse than none. */
  lowrelics: () => ['gold=100,income=102', 'gold=130,income=102', 'gold=160,income=103', 'gold=190,income=104', 'hp=104,barracks=0', 'hp=108,barracks=0']
    .map((t) => versus(t, parseSide(t))),
  /** What some tiles of `lead` do for the two things that cost matches at the start (D485). */
  lead: () => ['gold=120', 'barracks=1'].flatMap((t) => [0, 4, 8, 20].map((n) => `${t},lead=${n}`)).map((t) => versus(t, parseSide(t))),
  /** What the city and the two relics give from the start, as the game puts it together. */
  gifts,
  /** The eight mounts at the top grade, each on its own and three mixed. */
  mounts,
  /** Gear, mounts and skins together, whole and half, at three sizes of player. */
  stack,
  /** The stone and the ram alone, and a top relic with the talent line that goes its way. */
  relicstack: relicStack,
  /** The acceptance lines by the game's own formula and by the one to take its place. */
  draft: () => acceptance(FORMULAS.draft!),
  final: () => acceptance(FORMULAS.final!),
  /** The same for sides with breakthroughs and the banner, by the game's formula. */
  finalgrown: () => acceptGrown(FORMULAS.draft!, RULES),
  sources: () => [...sources(FORMULAS.final!, 1.4), ...sources(FORMULAS.final!, 1.9)],
  rivals: () => rivals(FORMULAS.final!),
  topquick: () => topQuick(FORMULAS.final!),
  /** One level more on every troop, all else equal, low on the ladder and high: +6% a level and +4%. */
  level: () => [6, 4].flatMap((p) => [1, 5, 9, 14].map((l) => versus(`+${p}% a level: ${l + 1} v ${l}`, units(100 + p * l), units(100 + p * (l - 1))))),
  /** Both sides equally grown: what a match between two such is like next to the standard one. */
  both: () => [
    ...[100, 125, 150, 200, 300].map((p) => versus(`both units ${p}`, units(p), units(p))),
    ...MAXED.map(([n, t]) => versus('both ' + n, parseSide(t), parseSide(t))),
  ],
  /** One side with everything in the quickest kill, or in the longest stand, against a standard
   *  side and against one as strong in the plain way. */
  extremes: () => [
    ...MAXED.map(([n, t]) => versus(n + ' v standard', parseSide(t))),
    ...MAXED.map(([n, t]) => versus(n + ' v units 184', parseSide(t), units(184))),
  ],
  /** The AI's styles and its skill levels against the standard one: how far off 50:50 two sides of
   *  one power already are before a loadout says anything. */
  styles: () => short(['style=1', 'style=2', 'style=3', 'style=4', 'skill=2', 'skill=1', 'skill=0']),
};

const MAXED: readonly [string, string][] = [
  ['all damage', 'atk=250,raze=200'],
  ['all standing', 'hp=250,castle=300,tower=300,guard=300'],
  ['all walls', 'castle=1000,tower=400,guard=400,towers=3'],
  ['top of the draft', TOP_DRAFT],
  ['top level', TOP],
];
