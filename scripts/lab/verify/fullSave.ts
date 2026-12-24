// The save that has everything (src/test/fullSave.ts), printed, for the walks to open the game with:
//   node --import ./scripts/tsResolve.mjs scripts/lab/verify/fullSave.ts > full.json

import { fullSave } from '../../../src/test/fullSave';

console.log(JSON.stringify(fullSave()));
