# Hexfront Rush — where things stand

The page to read first: what is current, the rules every change keeps, how a version goes out, and which document says what. As of 2026-12-07.

## Now

| | |
|---|---|
| Version | **0.5.8** (`package.json`); a build names itself `0.5.8+<commit>` (`scripts/buildId.mjs`). |
| Engine | **`ENGINE_VERSION` 29** (`src/sim/rules.ts`), since D181: the tutorial's opening hold (`EngineConfig.hold`, set only by the tutorial: in the first match the rival and the clock wait until blue has a barracks or any live troop, 45 s at most; other matches play as before); since D180: a barracks troop lands on the centre of a free neighbouring tile and holds still `LAND_HOLD` before it marches (since v28 the hold stops only its feet: it still finds targets and strikes); since D169: a side's luck (`SideSetup.luck`) tilts its card layout and mystery odds, solo campaign and quick matches only; since D166 a card flipped next to a map event claims it too (not across the border); a time limit per map since D148, no rally. |
| Latest decision | **D195** (view only, engine 29 unchanged, the results hitch on a Galaxy A16: as the results come in the board behind them holds its last frame for 1.2 s (`ResultPanel.holdsBoard`, `QualityRuntime` hold), the pieces rise into place instead of growing from small (a scaled layer is rastered again when it lands), the results keep the battle's resolution instead of the full density (no 50 ms resize, ~120 MB less GPU memory), and the confetti is made in a task of its own 80 ms before it flies -- frames over 50 ms in the 2.5 s after a match is decided cut from 12 to 4-5, the longest from 208 to ~100-180 ms). D194 (quality pick only, engine 29 unchanged, measured on a Galaxy A16: a Mali-G57 counts as a weak GPU, so such a phone starts on low -- 2x, 60 fps through a whole battle on the A16, where high at its full 2.75 drew 51-52, the GPU short of fill rate with the script at 6 ms a frame; and the governor steps high to low, which costs only resolution, once a window falls under 90 % of the target, not 80 % -- between the two a window had been neither slow nor stable, so a phone at 52 of 60 never stepped down; low to saver, which halves the frame cap, still waits for 80 %). D193 (review fixes to D191/D192, view only, engine 29 unchanged: a building's badge-ring pool is no longer a render group of its own -- one per building broke its band's batch, 94 vs 110 draw calls a frame with 18 buildings -- and trims on every update; a piece destroyed on the board is dropped from its depth band and rank table at once (`DepthBands.drop`), and the rank prune deletes in place). D192 (view only, engine 29 unchanged: the atlas pages, digit sheet and effect sheet stay on the GPU for good -- an ImageSource is one Pixi's GC unloads after 60 s unused, whatever the option says, and the big-troop page was then uploaded again inside the frame of the first giant (25 ms on desktop); the offer layers and every shared shape pool are render groups of their own (not each building's ring pool, D193), so a card's symbol moving when a soldier steps on it, or a pool growing, no longer rebuilds the whole board -- board rebuilds from 0.045 to 0.008 a frame, `_buildInstructions` from ~34 to ~14 ms/s; the decoded atlas bitmaps are kept, since WebGL context-loss recovery re-uploads from them). D191 (view only, engine 29 unchanged: the board's pieces sit in about 12 bands of depth, each its own render group (`view/depthBands.ts`), so a troop passing another, a hit flash or a new troop rebuilds the draw list of its band only, not the whole board; the top bar's fill and the quest sign's graphics are each their own small render group; the debug layer no longer clears its empty graphics every frame -- Pixi draw-list rebuilds cut from ~2.1 ms to ~0.3 ms a frame; `batchMode: 'no-batch'` does not help in Pixi 8.22). D190 (review fixes to D188/D189, engine 29 unchanged: a window slow only for its one longest frame counts half toward stepping quality down, so a lone GC or upload hitch no longer costs a level; a stall in the frame that ends or pauses the match is reported; a damaged building's hp bar never reads empty or full; the badge ring fades instead of hiding; the birth trail's ends are outward half discs; shape pools let go of what a peak left behind every 600 frames; shock rings and the tap marker are looked up without a key string). D189 (view only, engine 29 unchanged: per-frame garbage cut from ~21 MB/s to ~6 MB/s and Pixi draw-list rebuilds to about an eighth -- shapes redrawn every frame are shown from shared contexts by pooled Graphics that are moved and faded, never hidden (`view/shapePool.ts`); depth order writes zIndex as a rank only when it changes (`view/depthOrder.ts`); the board is its own render group; empty pens are not cleared; hot loops allocate nothing). D188 (no engine change: a played-match frame over a second is sent on its own as `long_frame`, with match time, ms since a building last fell, quality level, troops on the field and, where the browser has long-animation-frame, the script that held it (`app/stallWatch.ts`); the quality governor counts frames up to 1 s (was 0.25 s, so a very slow device never stepped down) and steps down after one window under half its target). D187 (view only: on a board lying down the top rail becomes a centred tab hung behind the badges, clock and tug bar, and the bottom rail is gone, the quest sign, gold and round buttons standing on the board; upright unchanged). D186 (view only, engine and version unchanged: in a match on a screen wider than tall the board lies on its side, forward to the right for either side, flat-top hexes; `Camera.turned`, the layers re-laid when the screen turns, troops and guards keep a screen facing of their own; the menu backdrop stays upright). D182–D185 (0.5.6/0.5.7: HUD label and quest bar fixes, first open goes to the tutorial, the page's loading bar, a stuck host or ad pause ends on a tap). D181 (the tutorial's opening hold: the first line and hand wait for the FIGHT banner, the rival and the clock wait for the player's first barracks, 45 s at most; `game.ts` split into `PauseState` / `MatchTimers` / `WatchMode`; engine 29). D180 (a troop trained at a barracks lands on the centre of a free neighbouring tile and holds still 0.55 s while its birth animation lands, still striking back; engine 27, the hold fix engine 28). D176–D179 (view and loading only, engine unchanged): one colour toolkit for the view (`view/color.ts`, `groundLook.ts` split out of `ground.ts`, pixel-identical) (D176); the match HUD redraws a piece only when what it shows changed (`view/drawSig.ts`) (D177); per-frame waste cut: event effects split into `view/eventFx.ts`, floating text, damage numbers, banners, birth glows and the ambient layer no longer rebuilt each frame (D178); half-size atlases on iPhone/iPad, the first atlas page and the fonts preloaded from `<head>`, the later pages uploaded to the GPU on the menu (`view/gpuWarm.ts`), the first match waiting only for the pages it can use, the audio unlock listeners removed once used (D179). D175: the walk is no longer a scooter push - the left and right steps are the same step half a cycle apart (`_rockw` in `tools/art3d/pose.py`), every walking troop re-rendered. D174: the castle guard reads at a glance without growing - a gilt plinth with a team inlay under his feet, a gilt-framed hp bar, a gold-crowned shako with a big team plume, a brown crossbow stock. D173 (the empty hand swings on the walk: militia, slinger, bowman, adept and ogre swing the free arm against the legs and out on the back swing; walk frames re-rendered, atlas repacked). D172: the hit flash is rate-limited per piece (`view/flashGate.ts`, at most one new flash every 0.8 s; the blows between still hurt), so a melee no longer strobes white. D171 (the second UI fix: a result card that never scrolls and says which castle fell, every star the painted `star.webp`, no mid-word wraps, a two-column pause card on a landscape phone, and the match HUD dressed like the menu cards: waxed walnut rails with a gilt bead, gilt corners on the quest sign, a gilt-rimmed status plate that stands clear of the round buttons), in `DECISIONS.md`. D170: a troop's canvas is centred on its feet, the axis it turns about, so turning and mirroring no longer throw it sideways; `art/units/axis.json` from `tools/art3d/axis.py`, old frames padded by `recentre.py`; barracks badges fit the troop's opaque box), in `DECISIONS.md`. D169: luck (a player on a losing run quietly gets a kinder card layout and mystery odds; quitting a match after 30 s counts as a loss). D168: troops walking up the screen are drawn turned up-left, weapon hand in front. D164–D169 since 0.5.4's D163: AI-painted card dressing and the result celebration (D164), solid price stickers (D165), claiming a map event from the next tile (D166, engine 25), event contrast (D167), back frames (D168), luck (D169, engine 26). D163 is the whole-UI fix: panels, the match HUD, effects and their clock, reduce motion; every feature a class of its own, one class per file. 0.5.3 is D156–D162: Playgama compliance, loading, ads and loss screen, first match, relay hardening. Damage numbers are pooled (`view/numPool.ts`) and `Num.destroy` takes its glyph sprites with it: about 650 glyph sprites were held off stage for 60–90 s by Pixi's GC list after a big fight, now 3; heap at match start levels off at about 27.5 MB. |
| Web | `hexfront.gamestao.com`, published by CI from every push to `main` that passes (`.github/workflows/ci.yml`). |
| Playgama | Since 2026-12-06 the game lives in the organization the connector is signed in to now: app `cmxbtngh31wl8il0hvbomt0ba` (the Bridge SaaS `publicToken` in `vite.playgama.config.js`), boards `campaign_stars` and `daily_wins`, covers and form filled. Qualification page `playgama.ai/play/2r4yystv4larr5`, 0.5.8 / engine 29 since 2026-12-07T10:13Z (`8c4b15e`: D186 the board lying down on a wide screen, D187 the landscape HUD; archive `cmxd417gi4uqpil0h0ndxl9lz`, check PASSED, Bridge 2.5.1; 0.5.7 was live from 09:06Z: `5e46ec4`, D183 first open goes straight to the tutorial, D184 the page's loading bar, D185 a stuck host or ad pause ends on a tap; archive `cmxd1jkj92zr5il0h3o9drl7f`, check PASSED, Bridge 2.5.1; 0.5.6 was live from 2026-12-06T16:24Z, 0.5.5 from 12:36Z). Recommended traffic is not on. The old app `cmwq4eogl1fwnjx0itl9z8wfb` (sandbox `playgama.ai/play/qlkukwuoqdopnt`, 0.5.3) belongs to another organization and is no longer updated. Moderation needs a person to pass the console's QA tool first. |
| Online | The relay (`server/relay.ts`) runs where the web build is served. The Playgama build has no relay (online is hidden there unless the page is opened with `?server=`). |
| Replay collector | Built and tested (`server/collect.ts`, `server/deploy/`), **not deployed**; the Playgama build sends no replays. |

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
