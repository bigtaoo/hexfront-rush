// LOADOUT= and LOADOUT_VS=: what a side brings to the lab's matches (setup.ts SideConfig, D370), for
// every tool here and for campaignTune.ts and luckTune.ts. LOADOUT is the side the tool measures,
// LOADOUT_VS the one it stands against; with neither set a tool plays the matches it always played.
//
//   LOADOUT='{"tower":150,"unitHp":[...]}'      a setup as the engine takes it, in JSON
//   LOADOUT=units=118,castle=109,income=101     the same in short, percent unless it says otherwise
//     units= / hp= / atk=     every troop's hp and damage / its hp / its damage
//     ogre= / ogre.hp= / ogre.atk=   one troop's; a later word wins over an earlier one
//     castle income tower guard raze (percent)   gold towers barracks skill style luck (as they are)
//     lead=                   tiles it may lead by before the rival's comeback counts them, 0 to 20
//     trait= / ogre.trait=    every troop's trait / one's, 0 to 3 (sim/traits.ts)
//   LOADOUT=power=1200,pick=77[,style=2]        a rival as the game makes it (RivalLoadout.forPower)
//
// A word it does not know, or a value the engine would clamp, is an error: a run of matches with a
// quietly different setup is worse than none.

import { UNIT_KEYS } from '../../src/sim/rules';
import { sideSetup, type SideConfig } from '../../src/sim/setup';
import { RivalLoadout } from '../../src/app/meta/core/rivalLoadout';

export type Side = Partial<SideConfig>;

const NUMS = ['skill', 'style', 'gold', 'castle', 'income', 'barracks', 'towers', 'luck', 'tower', 'guard', 'raze', 'relic', 'relicLv', 'lead'] as const;
const LISTS = ['unitHp', 'unitAtk', 'trait'] as const;
const std = (): number[] => UNIT_KEYS.map(() => 100);

/** One side with the same percent on every troop's hp and damage. */
export const units = (hp: number, atk = hp): Side => ({ unitHp: UNIT_KEYS.map(() => hp), unitAtk: UNIT_KEYS.map(() => atk) });

/** `s` as the engine will play it, or an error when that is not what was asked for. */
export function checked(s: Side): Side {
  const got = sideSetup(s) as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(s)) {
    if (!(NUMS as readonly string[]).includes(k) && !(LISTS as readonly string[]).includes(k)) throw new Error(`no such field in a loadout: ${k}`);
    // a standard value is left out of the engine's side
    const same = got[k] === undefined ? [v].flat().every((x) => x === 100 || x === 0) && ([v].flat().length === 1 || [v].flat().length === UNIT_KEYS.length) : JSON.stringify(got[k]) === JSON.stringify(v);
    if (!same) throw new Error(`loadout ${k}: ${JSON.stringify(v)} is out of range (the engine would play ${JSON.stringify(got[k] ?? 'standard')})`);
  }
  return s;
}

export function parseSide(text: string | undefined): Side {
  const t = (text ?? '').trim();
  if (!t) return {};
  if (t.startsWith('{')) return checked(JSON.parse(t) as Side);
  const out: Side = {}, hp = std(), atk = std(), trait = UNIT_KEYS.map(() => 0);
  const words = t.split(',').map((w) => {
    const [k = '', v] = w.split('=');
    const n = Number(v);
    if (v === undefined || v.trim() === '' || !Number.isFinite(n)) throw new Error(`loadout: "${w}" is not name=number`);
    return { k: k.trim(), n };
  });
  const val = (k: string) => words.find((w) => w.k === k)?.n;
  const power = val('power');
  let listed = false;
  if (power !== undefined) {
    const { unitHp, unitAtk, ...rest } = RivalLoadout.forPower(power, val('style') ?? 0, val('pick') ?? 1);
    Object.assign(out, rest);
    if (unitHp && unitAtk) {
      listed = true;
      unitHp.forEach((x, i) => (hp[i] = x));
      unitAtk.forEach((x, i) => (atk[i] = x));
    }
  }
  for (const { k, n } of words) {
    if (k === 'power' || k === 'pick') continue;
    const [name, half] = k.split('.');
    const at = (UNIT_KEYS as readonly string[]).indexOf(name!);
    if (k === 'trait' || half === 'trait') {
      trait.forEach((_, i) => at < 0 || i === at ? (trait[i] = n) : 0);
    } else if (at >= 0 || k === 'units' || k === 'hp' || k === 'atk') {
      listed = true;
      for (let i = 0; i < UNIT_KEYS.length; i++) {
        if (at >= 0 && i !== at) continue;
        if (k !== 'atk' && half !== 'atk') hp[i] = n;
        if (k !== 'hp' && half !== 'hp') atk[i] = n;
      }
    } else if ((NUMS as readonly string[]).includes(k)) (out as Record<string, number>)[k] = n;
    else throw new Error(`no such word in a loadout: ${k}`);
  }
  if (listed) Object.assign(out, { unitHp: hp, unitAtk: atk });
  if (trait.some((n) => n !== 0)) out.trait = trait;
  return checked(out);
}

/** The two sides the environment asks for: LOADOUT and LOADOUT_VS. */
export const envSides = (): { a: Side; b: Side } => ({ a: parseSide(process.env.LOADOUT), b: parseSide(process.env.LOADOUT_VS) });

/** A line saying what the run's loadouts are, or nothing when there are none: a tool prints it
 *  first, so numbers taken with a loadout are never read as the standard ones. */
export function sayLoadouts(): void {
  const { LOADOUT, LOADOUT_VS } = process.env;
  if (LOADOUT || LOADOUT_VS) console.log(`loadout  ${LOADOUT || 'standard'}  against  ${LOADOUT_VS || 'standard'}`);
}
