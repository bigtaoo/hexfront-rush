# Hexfront Rush: rules for working on the code

A 1v1 real-time territory game: a deterministic simulation in TypeScript, drawn with Pixi, on the web and on Playgama. Where to read on:

- [STATUS.md](STATUS.md): the current version, the known misses, the rules every change keeps, how a version is released, and a list of every document.
- [ENGINE.md](ENGINE.md): the layers and folders, the simulation, the netcode, the build.
- [GAMEPLAY.md](GAMEPLAY.md): the rules of the game as they are.
- [DECISIONS.md](DECISIONS.md): why things are as they are, by D number: the index, with the entries in `docs/decisions/`.

## Classes

- One class per file, tests included. Each feature is a class of its own.
- No methods written outside their class: no top-level `fn(owner, …)` that takes an instance of a project class. Give the feature a class that is handed its owner in the constructor.
- No module-level `let`. State belongs to an instance.
- Functions over plain data stay functions. `npm run check:classes` enforces all this over `src/`; the reasons are in ENGINE.md, "Classes".

## File size

No file under `src/`, `scripts/` or `server/` is over 500 lines, tests included. Split a long file by what it does; do not raise the limit. `npm run check:filelength` enforces it.

## Style

- Do not run prettier or any other formatter: the repo has none, and it would rewrite every file it touches. Match the lines around yours.
- Line ends are LF, on Windows too.
- Comments say why, and cite the D number of the decision they rest on.
- Art is made by the rules in [art/STYLE.md](art/STYLE.md), not drawn or edited by hand.

## The simulation

- `src/sim/` uses integers only: no floats, DOM, clock or `Math.random`.
- A change that alters how any match plays out bumps `ENGINE_VERSION`, and only then are `golden.json` and `goldenLoadout.json` made again. If a golden test fails and you did not mean to change the rules, the code is wrong, not the golden file.

## Checks

Run all of these before a commit. They do not depend on each other, so run them side by side:

```
npm run typecheck
npx vitest run
npm run check:filelength
npm run check:classes
```

`npm run check` runs everything in a row, as CI does.

- A change to what gets bundled also needs `npm run build && node scripts/checkBundle.mjs`, the size limits of the boot chunk, the home screen, the meta stylesheet and the atlas pages (`scripts/bundleBudget.mjs`).
- A test that times out while other sessions are busy on this computer: run that one file alone (`npx vitest run <file>`) before calling it broken.
- Write the test that fails first, then the fix.
- A change to a screen is looked at in the browser, upright at 360×640 and sideways at 640×360, in Chinese and in German.
- Words go into all thirteen languages at once: `src/shared/lang/`, or the system's own `lang/` folder.

## Several sessions at once

- Each session works in its own worktree, on its own branch, and changes only the files its task names. Run `npm ci` there; never link another folder's `node_modules`, because removing the worktree would delete it.
- These files belong to the session that integrates the work. Everyone else writes the lines they need into their hand-over note (`docs/meta/fix/<version>/<task>.md`):
  - `DECISIONS.md`, `docs/decisions/`, `STATUS.md`, `package.json`
  - `src/app/game.ts`, `src/app/boot.ts`
  - `src/app/meta/core/metaState.ts`, `src/app/meta/core/metaBus.ts`
- D numbers are handed out in blocks. Use only your own block.
- Never use a bare `git stash`: all worktrees share one stash.
- Stop only the processes you started.

## Only with the owner's yes

Pushing (a push to `main` puts the web build live), merging into `main`, and anything in the Playgama console. Publishing there is public and cannot be undone.
