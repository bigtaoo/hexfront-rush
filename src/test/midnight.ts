// A clock whose day ends between two readings, for the tests of what reads it once for one action.

import { DAY } from './metaRig';

/** The next reading of `rig`'s clock is the last millisecond of the day it is; every later one is
 *  in the day after. */
export function midnight(rig: { at: number }): void {
  const next = (Math.floor(rig.at / DAY) + 1) * DAY;
  let read = 0;
  Object.defineProperty(rig, 'at', { configurable: true, get: () => (read++ ? next + 1 : next - 1) });
}
