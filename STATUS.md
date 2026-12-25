# Hexfront Rush — where things stand

The page to read first: what is current, the rules every change keeps, how a version goes out, and which document says what. As of 2026-12-25.

## Now

| | |
|---|---|
| Version | **0.12.5** on the branch `fix-0.12.5` ([what it brings](docs/meta/fix/0.12.5.md), in Chinese), **not pushed and not merged into `main`**; it holds 0.12.3 and 0.12.4, which are not in `main` either. |
| Engine | **`ENGINE_VERSION` 44** in the code and on the web build; it also plays the replays of 42 and 43. The Playgama page is on 42. A replay or an online peer from another engine is refused. |
| Latest decision | **D713**; the numbers of 0.12.5 are D624–D713 ([docs/decisions/](docs/decisions/)). |
| Web | `hexfront.gamestao.com` serves **0.12.2** (70b37aab, 2026-12-24). CI publishes every push to `main` that passes (`.github/workflows/ci.yml`). |
| Playgama | The page `playgama.ai/play/qlkukwuoqdopnt` serves **0.7.3**, engine 42, since 2026-12-20. Uploaded and passed, not published: 0.12.2 and 0.12.3. Never uploaded: 0.12.4 and 0.12.5. The app is `cmwq4eogl1fwnjx0itl9z8wfb`; the zip is built for it with `PLAYGAMA_APP_ID=<id>`. The other app, `cmxbtngh31wl8il0hvbomt0ba`, belongs to another console organization and is not used. |
| Online | No relay is hosted. `server/relay.ts` runs by hand (`npm start`); elsewhere online is hidden unless the page is opened with `?server=`. |
| Replay collector | Built and tested (`server/collect.ts`, `server/deploy/`), **not deployed**; the Playgama build sends no replays. |

What each version before this one brought, and every upload with its ids: [docs/history.md](docs/history.md).


### Known misses, measured in 0.7.0

These were measured and are known. None of them blocks the release; each is a target for the next round. Figures are AI against AI, 1000 matches, engine 39 (41 plays the same match, D332).

- **Median match 3:29** (target 3:30–4:00, D286): the stronger ogre ends matches three seconds sooner.
- **Time at the troop cap 18%** (target 20–25%, D285): it goes with the matches that stall to 8:00, and every way of raising it brought those back.
- **Deep comebacks 5%** (target 10–15%, D287): a side that falls under 30% of the ground after 1:00 (80% of matches) wins 6%. Seven rules that made it harder to push back only made more matches stall to 8:00; a fix will need a faster end to the siege as well.
- **More epic and legendary barracks, counted over the whole match, wins 78–83%** (D282): mostly a result of winning. Counted at 1:30, before the match is decided, it is 63 / 56 / 52% (epic+legendary barracks / legendary barracks / epic+legendary from mysteries), inside the target.

## Rules every change keeps

- **`npm run check` passes before every commit.** It runs both typechecks (the browser code, and the erasable TypeScript that Node runs: relay, collector, scripts), every test, the file-length check, the class check, eslint's five rules (D706), and a web build weighed against the limits in `scripts/bundleBudget.mjs` (D684). CI runs the same.
- **No file under `src/`, `scripts/` or `server/` is over 500 lines**, test files included. Split a file by what it does instead of raising the limit.
- **Each feature is a class of its own, one class per file.** No partial classes (a top-level function taking an instance of a project class), no module-level `let`. `npm run check:classes` enforces it; see `ENGINE.md`, **Classes**.
- **The sim is deterministic.** `src/sim/` uses integers only, with no DOM, clock or `Math.random`; `determinismLint.test.ts` enforces it. `hashState` (`src/sim/hash.ts`) throws on a float, and on `undefined` in tests and the dev build (a shipped build hashes it like null and warns once), so either one fails loudly instead of desyncing two phones.
- **A change that alters a replay's outcome bumps `ENGINE_VERSION`.** Then regenerate `src/sim/golden.json` (`UPDATE_GOLDEN=1 npx vitest run src/sim/golden.test.ts` prints the new values). Campaign calibration (`npm run campaigntune`) and balance runs from an older engine no longer count, so rerun them. A replay from a version `playable()` does not name is skipped by `npm run replays`, not played wrong.
- **Face-down cards stay hidden.** Nothing hints at what is under a card, and the AI sees only its own face-up cards. Planning comes from what is visible on the map (events). See `GAMEPLAY.md`.
- **The relay is untrusted ground.** It stamps one command per seat per frame and caps each seat's commands. It takes only checkpoint hashes the clock has reached. It limits each address's sockets and rooms and each socket's message rate. Rooms nobody joins close after 10 minutes. See `ENGINE.md`, **Lockstep netcode**.
- **On Playgama, keep data in the Bridge's storage only.** No `localStorage` or `sessionStorage` on the portal. The Bridge's mock and the QA tool report the platform as `web`, so a check must look for the Bridge itself (`playgamaBuild()` in `src/app/host.ts`).
- **Views animate on the dt they are handed** (it follows the sim's pace and is 0 while paused), with easing from `src/view/ease.ts`. Shake, bounce and slide obey `motion.reduce()` (`src/view/motion.ts`); fades and colour changes stay.
- **The 13 language files (`src/shared/lang/*.ts`) move together.** A new key goes into every file, right after the keys of its own group. A meta system's words are its own thirteen files in `src/app/meta/<system>/lang/` instead.
- **The meta game (`src/app/meta`, docs/meta/core.md) shows only the phases up to `META_LEVEL`** (`metaGate.ts`; 1 since 0.8.0, 2 since 0.9.0, 3 since 0.10.0, 4 since 0.11.0, 5 since 0.12.0): a later phase's system shows, gives, saves and counts nothing, whatever the save holds. Goods change only through `Wallet`, time is read only from `MetaClock`, and the tutorial, the daily challenge and online never carry a loadout.
- **Before 0.8.0 (`META_LEVEL` 1) goes out anywhere, update the relay and the collector:** older ones drop the loadout from a replay. After it, no going back to 0.7.x: the old code throws the meta save away.
- **Art is built by script in Blender** (`tools/art3d`), by the rules in `art/STYLE.md`. After a model changes, run `audit.py <name>@all` on every frame before packing the atlas.
- **Every design decision gets a numbered entry in `docs/decisions/`** and a line in the index, `DECISIONS.md`: what was changed, where, and why.

## Releasing a version

The web build ships itself:
1. Push to `main`.
2. CI runs `npm run check`, the web build and the Playgama build (without the zip).
3. If all pass, CI publishes to Cloudflare the very `dist` it checked, then asks the site which version and commit it serves and fails if they are not this push's (D686).

The Playgama build is done by hand:
1. Raise `version` in `package.json`, `package-lock.json` (two fields) and the Version row above; `version.test.ts` holds them together (D687).
2. Run `npm run check`.
3. Run `npm run build:playgama`, with `PLAYGAMA_APP_ID=<id>` set to the app you upload to (see the Playgama row above). It writes `dist-playgama/` and zips it into `../dist/hexfront-playgama.zip`, with `index.html` at the archive's root and the Bridge SDK added. It prints the zip's sha256, the same for the same files on one machine (D688).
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
| [DECISIONS.md](DECISIONS.md) | The index of every design decision, D1 on; the entries, with the change and its reason, are in [docs/decisions/](docs/decisions/), fifty numbers a file. | current, append-only |
| [docs/history.md](docs/history.md) | What each version up to 0.12.4 brought, and which build went where. | history |
| [ANIMATION.md](ANIMATION.md) | How the map characters came to be Blender-rendered frame sequences: the routes weighed, the measurements, the follow-ups. | current for the method; its numbers carry their dates |
| [art/STYLE.md](art/STYLE.md) | The art style and the render-and-look rules every model passes. | current |
| [art/UNITS.md](art/UNITS.md) | Who the eleven units are (the ten troops and the castle guard), which the poses and motions follow. | current |
| [server/deploy/README.md](server/deploy/README.md) | Deploying the hosted replay collector and fetching its replays. | current (not deployed) |
| [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) | Font, sound and music licences, Playgama Bridge. | current |
| [CLAUDE.md](CLAUDE.md) | The rules for changing the code, read at the start of every session. | current |
| [docs/meta/META-PLAN.md](docs/meta/META-PLAN.md) | The meta game's design: nineteen systems in five phases, the numbers, the shop. | **archived**: done with 0.12.1; the manuals below say how it is now |
| [docs/meta/META-DEV-PLAN.md](docs/meta/META-DEV-PLAN.md) | How it was built: the sessions, who owned which files, D numbers and ports, the checks before each release. | **archived**: done with 0.12.1 |
| [docs/meta/contract-0.md](docs/meta/contract-0.md) | What the first three sessions agreed on. | current |
| [docs/meta/core.md](docs/meta/core.md) | Manual of the meta game's core: save, wallet, clock, loadout, payments, ads, tests. | current |
| [docs/meta/kit.md](docs/meta/kit.md) | Manual of the meta screens' components: parameters, examples, how to add a panel, words and icons. | current |
| [docs/meta/engine-1.md](docs/meta/engine-1.md) | Loadouts in the engine: what each field does, the rounding, old replays. | current |
| [docs/meta/units.md](docs/meta/units.md) | The troops' levels, their page and panel: numbers, what other systems need from it. | current |
| [docs/meta/city.md](docs/meta/city.md) | The city's four buildings, their page and panel: numbers, what other systems need from it. | current |
| [docs/meta/recruit.md](docs/meta/recruit.md) | Recruiting: the pools, the odds, the panels, what other systems need from it and how a second pool is added. | current |
| [docs/meta/idle.md](docs/meta/idle.md) | The mine cart: what it loads and when, the quick haul, what the home page draws it by. | current |
| [docs/meta/rewards.md](docs/meta/rewards.md) | What a match pays, the reward cards, the battle report, the results' strip. | current |
| [docs/meta/commander.md](docs/meta/commander.md) | The commander: the road of levels, one-time campaign rewards, the welcome of old players, recommended power, the last quick match rival. | current |
| [docs/meta/home.md](docs/meta/home.md) | The new home: its pages, where each way back leads, the guides and how one is added, what stands still behind it. | current |
| [docs/meta/art-1.md](docs/meta/art-1.md) | The icons of phases 1–3: the list, their size, how to render one again, what `art-2` still draws. | current |
| [docs/meta/art-2.md](docs/meta/art-2.md) | The icons of phases 4 and 5 and the six castle skins: how to render them again, how a skin is loaded on the board. | current |
| [docs/meta/pay.md](docs/meta/pay.md) | Payments on Playgama: the order of a purchase, what is still to be tried by hand on the platform, the draft of the console's product table; the arena's monthly leaderboard. | current |
| [docs/meta/arena.md](docs/meta/arena.md) | The arena: points, promotion matches, rivals, the tier road, seasons, the leaderboard, the six grounds. | current |
| [docs/meta/exped.md](docs/meta/exped.md) | The daily expedition: the five fights, the buff cards, the medals' shop, what else hears of it. | current |
| [docs/meta/tasks.md](docs/meta/tasks.md) | The day's tasks, the week's bar, the check-in and the achievements: the rules, the pool, what the other systems have to say on the bus. | current |
| [docs/meta/shop.md](docs/meta/shop.md) | The shop: its page, the products and what each gives, the limited offers and what brings them, the month card, gems for goods. | current |
| [docs/meta/pass.md](docs/meta/pass.md) | The season pass, the two funds and the season's page: levels, tracks, what each purchase opens, the turn of the season. | current |
| [docs/meta/relics.md](docs/meta/relics.md) | The relics: what each gives and what that is worth in matches, levels, the pool, the panels. | current |
| [docs/meta/talent.md](docs/meta/talent.md) | The talent tree: its thirty nodes, how a damaged row is read, what the lines are worth in matches. | current |
| [docs/meta/ascend.md](docs/meta/ascend.md) | Breakthroughs and class bonuses: tiers, prices, where the cards come from, what the match gets. | current |
| [docs/meta/elite.md](docs/meta/elite.md) | The elite campaign: what it pays, how its 42 rivals were measured, the win rate stage by stage. | current |
| [docs/meta/engine-2.md](docs/meta/engine-2.md) | Engine 44: the troop traits, the banner, `lead`; what each is worth in matches, the power weights, what they look like. | current |
| [docs/meta/econ.md](docs/meta/econ.md) | The meta game's economy: the simulator (`npm run econ`), suggested tables for all five phases, the caps the tests hold. | current |
| [docs/meta/skins.md](docs/meta/skins.md) | Castle skins, city flags and the collection: what each gives and comes from, the castle on the board, the panels. | current |
| [docs/meta/mounts.md](docs/meta/mounts.md) | The mounts: how two are made one, who rides, the eggs, what the eight are worth in matches. | current |
| [docs/meta/gear.md](docs/meta/gear.md) | The gear: slots, affixes and what each is worth in matches, drops, forging, rolling again, the panels. | current |
| [FIX-PLAN-0.12.5.md](FIX-PLAN-0.12.5.md) | The plan of 0.12.5: the sessions, who owned which files, what only the owner or a real device can settle (section 6). | **archived**: done with 0.12.5; [docs/meta/fix/0.12.5.md](docs/meta/fix/0.12.5.md) says what shipped |
| [META-FIX-PLAN.md](META-FIX-PLAN.md) | The plan of 0.12.2, the repairs after the check of 0.12.1. | **archived**: done; `docs/meta/fix/` says what shipped |
| [docs/meta/calib-3.md](docs/meta/calib-3.md) | The economy measured again for 0.12.5, before and after. | current |
| [docs/archive/COUNTERPLAY.md](docs/archive/COUNTERPLAY.md) | The fairness and counterplay proposal (v3.2–v4.2, 2026-11-12 to 11-14). | **archived**: numbers from engine 14 |
| [docs/archive/UI-AUDIT.md](docs/archive/UI-AUDIT.md) | The UI audit of 2026-11-15, with notes to 2026-11-24. | **archived**: the screens have changed since |
| [docs/archive/UI-FIX-PLAN.md](docs/archive/UI-FIX-PLAN.md) | The plan of the whole-UI fix of 2026-12-03, in three workstreams (D163). | **archived**: done, D163 says what shipped |

## Lab scripts

`scripts/lab/` holds the experiment benches. They are run by hand while tuning, never by CI. Each one's head comment says how to read its output.

| Command | What it answers |
|---|---|
| `npm run ladder [-- a b n \| all n \| styles n]` | How the AI levels and styles stand against each other. |
| `npm run levers` | What one advantage (gold, income, siege time…) is worth in win rate. |
| `npm run arena [-- squad \| quick \| mix]` | Does unit A beat unit B: squads of equal production cost on open ground (18 seeds a cell by default; `quick` is one, a smoke test). |
| `npm run axes` | What one design axis (speed, size, splash, aggro) is worth in production cost. |
| `npm run ailab -- '[w,w,w,w]' n` | A level-3 AI with these building weights against the standard one. |
| `npm run hclab -- '{…}' n` | A level-3 side with this setup against a standard one (`VS='{…}'` for the other side). |
| `npm run stuck [-- n]` | Troops standing still with somewhere to go, over n headless matches. |
| `META_LEVEL=<1–5> npm run econ [-- tables]` | How fast players grow with that many phases on, against META-PLAN.md 7.2; `tables` says which numbers are the game's own and which still suggested. About 12 s. |

Kept in `scripts/` itself, because they are part of the routine: `balance`, `campaign`, `campaigntune`, `replays`, `replay`, `storeShots` (the store screenshots and trailer, into `store/`), `slowOpen` (first open on a throttled line, D323), and the build helpers.
