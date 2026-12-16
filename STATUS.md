# Hexfront Rush — where things stand

The page to read first: what is current, the rules every change keeps, how a version goes out, and which document says what. As of 2026-12-16.

## Now

| | |
|---|---|
| Version | **0.6.0** (`package.json`); a build names itself `0.6.0+<commit>` (`scripts/buildId.mjs`). |
| Engine | **`ENGINE_VERSION` 35** (`src/sim/rules.ts`), since D265 (the healer and the siege ram balanced). 0.6.0 moved it 29 → 35 (D221–D226 balance, D251–D265 new units); D271 and D272 did not touch it. A replay or an online peer from another engine version is refused, as before. |
| Latest decision | **D271** (view and texts only, engine 35 unchanged); **D272** records the AI trials that did not fix L2 beating L3. Before 0.6.0 the last was D200 (0.5.9: frame time, memory and hitch fixes, `long_frame` telemetry); D1–D200 are in `DECISIONS.md`. |
| Web | `hexfront.gamestao.com`, published by CI from every push to `main` that passes (`.github/workflows/ci.yml`). |
| Playgama | App `cmxbtngh31wl8il0hvbomt0ba` in the organization the connector is signed in to (the Bridge SaaS `publicToken` in `vite.playgama.config.js`), boards `campaign_stars` and `daily_wins`, covers and form filled. Qualification page `playgama.ai/play/2r4yystv4larr5`: 0.6.0 / engine 35 since 2026-12-16T14:15Z (`af335fb`, archive `hexfront-rush-0.6.0-engine35` `cmxq7lid606dwfq0h8qs48tb9` PASSED, Bridge 2.5.3; release `cmxq7pgdk070zin0hnys6gacx`, revision `cmxq7pk4w0718in0h7pwwiqf3`). Recommended traffic is not on. The old app `cmwq4eogl1fwnjx0itl9z8wfb` (sandbox `qlkukwuoqdopnt`, 0.5.3) belongs to another organization and is no longer updated. Moderation needs a person to pass the console's QA tool first. |
| Online | The relay (`server/relay.ts`) runs where the web build is served. The Playgama build has no relay (online is hidden there unless the page is opened with `?server=`). |
| Replay collector | Built and tested (`server/collect.ts`, `server/deploy/`), **not deployed**; the Playgama build sends no replays. |

### What 0.6.0 brought

0.6.0 was built by several sessions in parallel, each on its own branch, then merged into `main`:

- **Telemetry (D201–D206).** One `match_start` per match with the same dimensions as `match_end`, a cap on events per match. Each tutorial step reported, a skipped tutorial counted. How a match was left and the tile share at that moment (`match_end`). `page_back` after the page went to the background. First flip and first win. Menu clicks.
- **Board readability (D211–D215).** Rarity reads by shape: rings under a troop (rare 1, epic 2, legendary 3) and gems on a barracks badge. A price you cannot afford folds into a grey coin. Territory is a team-coloured inner edge, the ground stays visible. Floating text sits on a dark plate. Troops of one kind on one tile stack into a squad with a `×n` tag.
- **Balance rework (D221–D226, engine 29 → 34).**
  - Unit stats come from a search, so every unit lands at 30–70% against every other at equal production cost.
  - The watchtower splashes 0.8 tiles. A mystery card costs 35 and an empty draw keeps only its own tile. One tier-3 plot moved into the near zone.
  - The comeback subsidy is stronger and also pays into the castle. Troop cap 65 → 80, siege damage +45% → +80% a minute.
  - The 42 campaign stages were recalibrated.
- **Codex, star unlocks, results (D241–D245).** A troop codex that lights up once a troop has been trained (unseen ones are silhouettes). Star-unlocked quick-match terrains and player flags. The results card counts the most buildings standing at once. Save fields for all of it, old saves migrated.
- **Two new units (D251–D267, engine 35).** The healer (rare: mends the most hurt ally nearby, fights once its heals run out) and the siege ram (epic: walks past troops to smash buildings, ×3 against buildings), with frames, atlas, effects, sounds and 13 languages. Barracks draw their troop by weight. The AI builds a tower early when a ram comes near.
- **Wrap-up (D271–D272).** The tower's splash has a hit and ring of its own. The mystery-card texts say 35 and the empty draw. The codex shows splash, heals and casts, and the building multiplier. D272 is the search for an AI fix that did not land (see the first miss below).

### Known misses in 0.6.0

These were measured and are known. None of them blocks the release; each is a target for the next round.

- **The skilled AI beats the standard one (D265, D272).** L2 wins about 55% against L3 (480 games). Every change that made L3 win spread its barracks back from the front row, and that stretched AI-vs-AI matches toward the 8:00 limit; more than thirty variants are in D272. Low AI levels appear only as 17 campaign rivals and the quick match's easy level, all measured against the rival they really face.
- **Deep comebacks 8%** (target 10–15%): how often the winner had dropped below 30% of the ground after 1:00.
- **About one AI-against-AI match in five runs to the 8:00 limit** and is decided on ground (55 of 200 at D225; 91 of 500 in D272's baseline).
- **The side that built more epic and legendary barracks wins 74%** (target under 70%). Counted over the whole match it is mostly a result of winning; counting only barracks built before 1:30 it is 59%.
- **The heavy mix (shield, ogre, ogre) averages 26%** in `arena -- mix`, down from 39%: both new mixes (mend, siege) beat it.
- **Time at the troop cap 21%** (target about 24%): the ram knocks barracks down and the healer takes barracks slots.
- **Campaign chapters 4 and 5 are 5–6 points easier than their targets** (65/60, 56/50 per 16-game run; one stage's standard error is ±12).
- **The siege ram's arena average is 32%**: its job is buildings, which the arena does not have.

## Rules every change keeps

- **`npm run check` passes before every commit.** It runs both typechecks (the browser code, and the erasable TypeScript that Node runs: relay, collector, scripts), every test, the file-length check and the class check. CI runs the same.
- **No file under `src/`, `scripts/` or `server/` is over 500 lines**, test files included. Split a file by what it does instead of raising the limit.
- **Each feature is a class of its own, one class per file.** No partial classes (a top-level function taking an instance of a project class), no module-level `let`. `npm run check:classes` enforces it; see `ENGINE.md`, **Classes**.
- **The sim is deterministic.** `src/sim/` uses integers only, with no DOM, clock or `Math.random`; `determinismLint.test.ts` enforces it. `hashState` (`src/sim/hash.ts`) throws on a float, and on `undefined` in tests and the dev build (a shipped build hashes it like null and warns once), so either one fails loudly instead of desyncing two phones.
- **A change that alters a replay's outcome bumps `ENGINE_VERSION`.** Then regenerate `src/sim/golden.json` (`UPDATE_GOLDEN=1 npx vitest run src/sim/golden.test.ts` prints the new values). Campaign calibration (`npm run campaigntune`) and balance runs from an older engine no longer count, so rerun them. A replay from another engine version is skipped by `npm run replays`, not played wrong.
- **Face-down cards stay hidden.** Nothing hints at what is under a card, and the AI sees only its own face-up cards. Planning comes from what is visible on the map (events). See `GAMEPLAY.md`.
- **The relay is untrusted ground.** It stamps one command per seat per frame and caps each seat's commands. It takes only checkpoint hashes the clock has reached. It limits each address's sockets and rooms and each socket's message rate. Rooms nobody joins close after 10 minutes. See `ENGINE.md`, **Lockstep netcode**.
- **On Playgama, keep data in the Bridge's storage only.** No `localStorage` or `sessionStorage` on the portal. The Bridge's mock and the QA tool report the platform as `web`, so a check must look for the Bridge itself (`playgamaBuild()` in `src/app/host.ts`).
- **Views animate on the dt they are handed** (it follows the sim's pace and is 0 while paused), with easing from `src/view/ease.ts`. Shake, bounce and slide obey `motion.reduce()` (`src/view/motion.ts`); fades and colour changes stay.
- **The 13 language files (`src/app/lang/*.ts`) move together.** A new key goes into every file, right after the keys of its own group.
- **Art is built by script in Blender** (`tools/art3d`), by the rules in `art/STYLE.md`. After a model changes, run `audit.py <name>@all` on every frame before packing the atlas.
- **Every design decision gets a numbered entry in `DECISIONS.md`**, with what was changed, where, and why.

## Releasing a version

The web build ships itself:
1. Push to `main`.
2. CI runs `npm run check` and the web build.
3. If both pass, CI publishes the build to Cloudflare.

The Playgama build is done by hand:
1. Raise `version` in `package.json`.
2. Run `npm run check`.
3. Run `npm run build:playgama`. It writes `dist-playgama/` and zips it into `../dist/hexfront-playgama.zip`, with `index.html` at the archive's root and the Bridge SDK added.
4. Try the zip locally first (`npm run dev:playgama` serves the Playgama page on 5208).
5. Upload in the Playgama developer console:
   - `start_archive_upload`, with the version in the name and the zip's exact size in bytes.
   - PUT the zip to the URL it returns (`Content-Type: application/zip`).
   - `confirm_archive_upload`.
   - Poll `get_archive_status` until the state is `PASSED`. That takes about 60–90 s; processing finishes first, then the Bridge SDK is found.
6. Publish the sandbox: `get_qualification_state` with the archive id (check `publish.allowed`), then `publish_for_qualification`; follow it in `get_publications` until `PUBLISHED`.
   - **Publishing is public and cannot be undone. It needs the owner's explicit yes each time.**
   - The update note is 80–500 characters, Latin letters only, with no links.
7. Leave these to the owner in the console:
   - moderation, after a person has passed the QA tool;
   - catalog updates;
   - recommended traffic.

The hosted replay collector, if it is ever turned on:
1. Run `npm run pack:collector`.
2. Deploy as `server/deploy/README.md` says.
3. Build Playgama with `VITE_REPLAY_URL=https://hf.gamestao.com/r`.

## Documents

| Document | What it is | State |
|---|---|---|
| [README.md](README.md) | Running, building, checking; the commands and the layout of the code. | current |
| [STATUS.md](STATUS.md) | This page. | current |
| [GAMEPLAY.md](GAMEPLAY.md) | The rules as they are: match flow, map, cards, units, economy, AI, controls, platform, audio. | current |
| [ENGINE.md](ENGINE.md) | Fixed-point sim, PRNG streams, hashing, replays, lockstep netcode, the relay protocol, the frame loop. | current |
| [DECISIONS.md](DECISIONS.md) | Every design decision, D1 on, numbered, with the change and its reason. | current, append-only |
| [ANIMATION.md](ANIMATION.md) | How the map characters came to be Blender-rendered frame sequences: the routes weighed, the measurements, the follow-ups. | current for the method; its numbers carry their dates |
| [art/STYLE.md](art/STYLE.md) | The art style and the render-and-look rules every model passes. | current |
| [art/UNITS.md](art/UNITS.md) | Who the nine units are, which the poses and motions follow. | current |
| [server/deploy/README.md](server/deploy/README.md) | Deploying the hosted replay collector and fetching its replays. | current (not deployed) |
| [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) | Font, sound and music licences, Playgama Bridge. | current |
| [COUNTERPLAY.md](COUNTERPLAY.md) | The fairness and counterplay proposal (v3.2–v4.2, 2026-11-12 to 11-14). | **archived**: numbers from engine 14 |
| [UI-AUDIT.md](UI-AUDIT.md) | The UI audit of 2026-11-15, with notes to 2026-11-24. | **archived**: the screens have changed since |
| [UI-FIX-PLAN.md](UI-FIX-PLAN.md) | The plan of the whole-UI fix of 2026-12-03, in three workstreams (D163). | **archived**: done, D163 says what shipped |

## Lab scripts

`scripts/lab/` holds the experiment benches. They are run by hand while tuning, never by CI. Each one's head comment says how to read its output.

| Command | What it answers |
|---|---|
| `npm run ladder [-- a b n \| all n \| styles n]` | How the AI levels and styles stand against each other. |
| `npm run levers` | What one advantage (gold, income, siege time…) is worth in win rate. |
| `npm run arena [-- squad \| mix]` | Does unit A beat unit B: squads of equal production cost on open ground. |
| `npm run axes` | What one design axis (speed, size, splash, aggro) is worth in production cost. |
| `npm run ailab -- '[w,w,w,w]' n` | A level-3 AI with these building weights against the standard one. |
| `npm run hclab -- '{…}' n` | A level-3 side with this setup against a standard one (`VS='{…}'` for the other side). |
| `npm run stuck [-- n]` | Troops standing still with somewhere to go, over n headless matches. |

Kept in `scripts/` itself, because they are part of the routine: `balance`, `campaign`, `campaigntune`, `replays`, `replay`, and the build helpers.
