// What the calibration plays: a case is two sides and how many pairs of matches they have met in. A
// pair is one map played twice with the colours swapped, so neither the map nor the colour is ever
// part of what a case measures.

import { createHash } from 'node:crypto';
import { ENGINE_VERSION } from '../../../src/sim/rules';
import { checked, type Side } from '../loadoutArg';
import { RULES } from './rulesPrint';

export interface Case {
  /** What the report calls it. */
  name: string;
  /** The file its rows are kept in: the same sides are the same matches, whatever they are called. */
  id: string;
  /** The two sides of pair `i`; the same for the same i, always. */
  sides(i: number): { a: Side; b: Side };
}

/** One finished match, as a line of the case's file keeps it. */
export interface Row {
  /** The pair's index. */
  i: number;
  /** Whether side a was blue. */
  blue: 0 | 1;
  /** Side a's result: 1 won, 0 lost, 0.5 drawn. */
  win: number;
  secs: number;
  /** result.reason: 'razed', 'time' ... */
  why: string;
  /** Second each side's castle fell, -1 if it stood; and its lowest hp, percent. */
  downA: number;
  downB: number;
  lowA: number;
  lowB: number;
  /** Side a's share of the owned tiles at 60 s and at 120 s of play, percent; -1: over by then. */
  at60: number;
  at120: number;
}

export interface Job {
  id: string;
  i: number;
  a: Side;
  b: Side;
}

export const VERSION = ENGINE_VERSION;
/** The seeds `npm run balance` plays, so a pair here is a match that report can show. */
export const seedOf = (i: number): number => (1000 + i * 7919) >>> 0;

/** Two fixed sides. With a trait, the banner or a `lead` on either, the engine's code is part of the case: their
 *  rules change within a version. Without them a match is the last version's, which the tests hold to. */
export function versus(name: string, a: Side, b: Side = {}): Case {
  const pair = { a: checked(a), b: checked(b) };
  const id = createHash('sha1').update(JSON.stringify([sorted(a), sorted(b), ...(grown(a) || grown(b) ? [RULES] : [])])).digest('hex').slice(0, 12);
  return { name, id, sides: () => pair };
}

/** Sides that differ from pair to pair; `id` names the rule that makes them and must change with it. */
export const drawn = (name: string, id: string, sides: Case['sides']): Case => ({ name, id, sides });

const grown = (s: Side): boolean => !!(s.trait || s.relic || s.lead);
const sorted = (s: Side): [string, unknown][] => Object.entries(s).sort(([x], [y]) => (x < y ? -1 : 1));
