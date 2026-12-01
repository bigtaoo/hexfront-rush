// Who won, as the player is told and credited (D150). The sim ends a match with the side holding
// more tiles at the time limit, and with TEAM_NONE on an even split; the app counts that even
// split as a win for both sides. The player cannot steer their troops, so a dead-level board at
// the bell is luck, not a result either side should be punished for. Logs (recorder,
// replayUpload) still write 'drawn': they record what the sim said, not what was credited.

import { TEAM_NONE } from '../sim/rules';

/** Whether `me` won a match the sim ended with `winner` (undefined: it has not ended). */
export const wonMatch = (winner: number | undefined, me: number): boolean => winner === me || winner === TEAM_NONE;
