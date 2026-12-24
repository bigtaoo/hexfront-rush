// Tasks, check-in and achievements: the numbers (owner: the `tasks` session, phase 2; META-PLAN.md
// 6.3). Tables only, no logic and no save: the calibration changes what is in here and nothing
// else. As `econ` simulated them (docs/meta/econ.md 4.9), which reads activity as earned over about
// eight matches a day.

import { g } from '../gift';

export const TASKS_ECONOMY = {
  /** Activity: opening the game, a match played to its end, each of the day's drawn tasks. 110 in
   *  all, so one of the drawn tasks may be left out and the last chest still opens (D692). */
  activity: { login: 10, match: 20, drawn: 20, drawnN: 4 },
  /** The day's and the week's chests: at how much activity, and what is in them. The week's last
   *  takes five days of 90. */
  day: [
    { at: 30, gift: [g('crowns', 40)] },
    { at: 60, gift: [g('crowns', 40), g('plans', 2)] },
    { at: 90, gift: [g('crowns', 60), g('ticket', 1)] },
  ],
  week: [
    { at: 150, gift: [g('crowns', 100), g('plans', 10)] },
    { at: 300, gift: [g('crowns', 200), g('card', 6, 2)] },
    { at: 420, gift: [g('gems', 100), g('card', 2, 3)] },
  ],
  /** Seven days, then the first again. */
  checkin: [
    [g('crowns', 50)], [g('plans', 3)], [g('card', 6, 1)], [g('gems', 30)],
    [g('crowns', 120)], [g('card', 4, 2)], [g('ticket', 5)],
  ],
  /** What each achievement pays, by group: the game's own twelve, then the growth's and the arena's. */
  achievements: [
    { of: 'old', n: 12, gift: [g('gems', 30), g('crowns', 60)] },
    { of: 'easy', n: 8, gift: [g('gems', 20), g('crowns', 60)] },
    { of: 'middle', n: 8, gift: [g('gems', 40), g('crowns', 150)] },
    { of: 'long', n: 6, gift: [g('gems', 80), g('crowns', 400)] },
  ],
  /** How much each task of the pool asks for (tasks/taskPool.ts), where that is not one. The median
   *  side of 40 matches of AI against AI turned over 49 tiles and had 6 mines, 3 map events and 26
   *  epic or legendary troops, so each is two or three matches' worth. */
  pool: { win: 3, flip: 150, mine: 15, event: 8, epic: 40 },
} as const;
