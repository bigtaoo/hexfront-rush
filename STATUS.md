# Hexfront Rush — where things stand

The page to read first: what is current, the rules every change keeps, how a version goes out, and which document says what. As of 2026-12-24.

## Now

| | |
|---|---|
| Version | **0.12.4** on the branch `fix-0.12.3-names`: 0.12.3 (D597–D614, with the name filter D620, D621) and two repairs, D622 and D623. 2026-12-24, **not pushed and not merged into `main`**, not uploaded; the Playgama archive of 0.12.3 is up, not published. **0.12.2** on `main`, pushed 2026-12-24 (70b37aab, CI 51554640315 green) and **live on the web build** (merged from `fix`; `package.json`; all five phases of the meta game, `META_LEVEL` 5, D546, and the repairs after the check of 0.12.1, D549–D596); its Playgama archive is up but not published. **Pushing `main` publishes the web build**; a relay or collector someone runs by hand must be on the same engine (D542), none is hosted today. The versions before it are commits on the way there: 0.8.0 (phase 1, D537) a6b2573, 0.9.0 (phase 2, D539) 977a2c7, 0.10.0 (phase 3, D540) a138430, 0.11.0 (phase 4, D542) 0b40a2b, 0.12.0 (phase 5, D546) 02f93cc, 0.12.1 (D547, D548) 83c595c. The Playgama page is still 0.7.3; a build names itself `<version>+<commit>` (`scripts/buildId.mjs`). |
| Engine | **`ENGINE_VERSION` 44** on `main` and the web build: loadouts (D370–D374), breakthrough traits, the banner and `lead` (D480–D485). A match without them plays tick for tick as on 42, so the campaign's calibration still counts, and 44 plays the replays of 42 and 43. The Playgama build online is still on 42, since D343 (a side loses when its last building falls, not its castle). The web build serves 44 since 2026-12-24 (70b37aab; 42 from 2026-12-17), the current Playgama page serves 42 since 0.7.1 (2026-12-17T11:43Z; 0.7.3 since 2026-12-20T10:39Z); the other Playgama app is still on 35. 0.7.0 moved it 35 → 41: D281–D286 (balance, 36–39), D331–D332 (AI, 40–41); the campaign was recalibrated on 41 (D333) and checked again on 42 (D343). A replay or an online peer from another engine version is refused, as before. |
| Latest decision | **D623**, on `fix-0.12.3-names`: 0.12.4 (D622, D623), listed under "What 0.12.4 brings". Before it **D621**, on the same branch: 0.12.3 (D597–D614, D620, D621), listed under "What 0.12.3 brings". Before it **D596**, on `main` and the web build: 0.12.2, the repairs of `META-FIX-PLAN.md`, D549–D596, listed under "What 0.12.2 brings". Before it **D548**: 0.12.1, medals buy relic shards, with **D547** (the player picks the avatar frame; one more at commander level 30). Before it **D546**: 0.12.0, the meta game's phase 5 switched on (gear D510–D514, mounts D515–D519, skins and the collection D520–D525), with **D544** (rivals from gold up are stronger, king 2.40 → 3.30) and **D545** (all of phase 5 together measured). Before it **D542** and **D543**: 0.11.0, the meta game's phase 4 switched on (engine 44 D480–D489, relics D490–D494, talents D495–D499, breakthroughs and class bonuses D500–D504, the elite campaign D505–D509), with D543: what a side starts with brings its own `lead`, a smaller cup, new power weights. Before it **D541**: new colours for three arena grounds. Before it **D540**: 0.10.0, the meta game's phase 3 switched on (payments D450–D454, the shop D455–D463, the season pass and funds D465–D471). Before it **D539**: 0.9.0, the meta game's phase 2 switched on (the arena D420–D430, the expedition D435–D439, the tasks D440–D445, avatar frames D538). Before it **D537**: 0.8.0, phase 1 switched on. It is D351–D418 and D530–D537: core D351–D359, screens D360–D364, loadouts and their weights in the engine D370–D379, troop levels D380–D384, the city D385–D389, recruiting D390–D394, the mine cart D395–D399, match rewards D400–D404, the commander D405–D409, the home D410–D418, the economy D530–D536. On `main` **D350** (the store pictures and trailer shot again on 0.7.4; `storeShots` takes only a match the player wins and ends the trailer where the last building falls; scripts and `store/` only, nothing uploaded). Before it **D349** (`load_stage` events for the start's stretches, `bridge.gameVersion` set before `initialize()`), with **D348** (the opening as the player had it: `first_frame`, `seen_3s`/`seen_10s`, `first_pointer`, `frame_stall`/`frame_resume`, `early_beat`, the canvas's share in view) and **D347** (`game_ready` goes out with the first frame the loading screen is not over, or by the clock on a visible page that draws none, `ReadySignal`; "Tap to continue" over a match a host's pause holds, `PauseHint`). All three are 0.7.4: telemetry and two fixes, no change to the tutorial or the rules; written 2026-12-20, committed 2026-12-21 with D350, not pushed, not uploaded (the Playgama connector was signed in to the other organization that day, so neither the archive nor the media could go to the current app). Before them **D346** (the corner speaker is the switch for all sound, `SoundSwitch`), D345 (atlas pages go up to the GPU under the loading screen, `gpu_warm`) and D344 (the audio chain is built while loading, `audio_open`): 0.7.3, on the Playgama page since 2026-12-20T10:39Z (archive `cmxvnhfqf8a6hgy0hm05uqsrm`, QA self-check 59/59) and on the web since main b1754b0. Before them D343 (win by razing every rival building). 0.7.0 is D281–D341; 0.6.0 was D201–D272 (telemetry, readability, balance rework, codex, the healer and the siege ram). All of them are in `DECISIONS.md`. |
| Web | `hexfront.gamestao.com`, published by CI from every push to `main` that passes (`.github/workflows/ci.yml`). |
| Playgama | Two apps, one per console organization; the connector is signed in to one or the other, and the zip's Bridge SaaS `publicToken` must be the id of the app it goes to (`PLAYGAMA_APP_ID=<id> npm run build:playgama`, default `cmxbtngh31wl8il0hvbomt0ba`). **Current: `cmwq4eogl1fwnjx0itl9z8wfb`**, the owner's choice from 2026-12-17 because that account has the traffic bonus. Its qualification page `playgama.ai/play/qlkukwuoqdopnt` serves 0.7.3 / engine 42 since 2026-12-20T10:39Z (archive `hexfront-rush-0.7.3-engine42` `cmxvnhfqf8a6hgy0hm05uqsrm` PASSED, Bridge 2.5.3; release `cmxvprau48io8gy0h66mq6sem`); 0.7.1 was there 2026-12-17T11:43Z–2026-12-20T10:39Z (archive `cmxrho1h9301ali0hfa2j88s2`), 0.7.0 10:24Z–11:43Z before it; 0.12.2 / engine 44 was uploaded 2026-12-24 (archive `hexfront-rush-0.12.2-engine44` `cmy1d8sxi1py8mw0hnvhzz8f6`, build `0.12.2+9f89500`, 10 546 462 bytes, PASSED, Bridge 2.5.3) and never published; 0.12.3 / engine 44 (with the name filter) followed the same day (archive `hexfront-rush-0.12.3-engine44` `cmy1o2z4m0ho0gp0h4gwmr5t8`, build `0.12.3+a6afd36`, 10 552 204 bytes, PASSED, Bridge 2.5.3) and is **not published**, the page still serves 0.7.3; its QA self-check (agent mode, 2026-12-24) gave 59 passed, 1 failed, 1 left to the owner (`category:sensitive`: recruiting is a random draw for gems that money can buy), 13 not applicable. The failure is `payments:nonconsumable:reward`: the QA tool gives every purchase the same `orderId`, the game takes the second one for the first and gives nothing (a consumable is then lost, `no_ads` arrives after a reload); fixed in 0.12.4 (D622), which has not been through QA; boards `campaign_stars`, `daily_wins` and `arena_rating` and the 18 products (`docs/meta/pay.md` section 7) are in the console, covers done; the free traffic run `cmxrf1c5b2pn1li0hk3yalk3j` (the owner turned it on, about 50 plays) runs 2026-12-17T10:27Z–2026-12-20T10:27Z, so its first 75 minutes went to 0.7.0; one referral bonus (about 75 plays) is left; screenshots and trailer not uploaded (shot again on 0.7.4, D350: 12 pictures in `store/`, the trailer in `D:\new\archive\store-0.7.4`, seed 6, the player wins). The other app `cmxbtngh31wl8il0hvbomt0ba` (page `playgama.ai/play/2r4yystv4larr5`) stays on 0.6.0 / engine 35. Moderation needs a person to pass the console's QA tool first. |
| Online | No relay is hosted (checked 2026-12-24: `hexfront.gamestao.com` is static files, `/ws` and `/r` answer 404, and the collector's `hf.gamestao.com` does not answer). `server/relay.ts` runs by hand (`npm start`) and serves the game beside it; elsewhere online is hidden unless the page is opened with `?server=`. The Playgama build has no relay (online is hidden there unless the page is opened with `?server=`). |
| Replay collector | Built and tested (`server/collect.ts`, `server/deploy/`), **not deployed**; the Playgama build sends no replays. |

### Since 0.7.0 (0.7.1: on the web and the current Playgama page)

- **Win by razing every building (D343, engine 42).** A side loses when its last building (castle, mine, tower or barracks) falls; the castle is one building among them. When the castle falls the match goes on: its guard is gone for good, both sides see a banner, and troops march on the nearest building left. The 8:00 clock and its tile count are unchanged. AI against AI (200 matches): median 3:55 (was 3:26), 12.5% run to the clock (was 11.5%); a castle falls in 87% of matches and its side holds on a median 0:19 more and wins 1%. The AI ladder and the campaign chapters stay within noise of D332/D333; the par of 1-7 and 4-6 went up 15 s.
- **More price stickers, barracks level on the helmet (D342, view only).** Every affordable card within 2.5 tiles of the camera's centre shows its price; beyond that each card kind keeps two numbers (was two per price, so mines and level-2 barracks shared theirs). The folded coin is larger. A barracks helmet has no spike at level 1, one at level 2 and a crown of three at level 3.

### What 0.12.4 brings

Two repairs on top of 0.12.3 (`docs/meta/fix/0.12.4.md`); engine, save and texts are unchanged.

- **Purchases.** One purchase is told from another by both of the host's names for it, `orderId` and `externalId`, and what is bought for good goes by the save alone (D622). On a host that numbers every purchase the same, as the QA tool does, the second one was paid for and not given.
- **Settings.** The language box has its own look back; a style of the codex with the same name had overwritten it (D623).

### What 0.12.3 brings

What the check of 0.12.2 left open (`docs/meta/fix/0.12.3.md` has every number and what is still open). The engine is still 44; the save gains one field, `meta.pay.late`.

- **Purchases and tabs.** The promotion offer waits instead of being lost where payments are not open yet (D597). A tab that finds its goods already given by another tab takes that tab's save before it writes (D598). The note about goods that arrived late survives a reload (D601).
- **Ads** have a time limit of their own, so a host that never answers no longer holds the button (D600).
- **Strength.** The ram, the lizard and two gear affixes are back in line with the rest (D610). Elite stages are measured on their own map, the one the player plays: all 42 now lie between 46% and 59% (18,000 matches, 25 stages have a new rival) (D613). The expedition's fifth fight for a player with everything maxed is won 37% of the time (about half before), and nothing changes below 3600 power, which a free player has not reached by day 90 (D611).
- **Pay.** The three limited offers give fewer crowns and more gems and plans: a big spender's troops are 2.3 times as fast as a free player's at day 7 (3.5 before) and 1.9 at day 30 (D612).
- **Look.** The whelp's ring of fire and four other trait effects are easier to see (D605, D606); parts that are not panels are now measured for overflow too (D607).
- **Names.** Nicknames on the boards that swear, in any of the 13 languages, show as "Player" with place and score kept (D620), and the arena's rivals use only our own list of names, never a real player's (D621).
- **Checks.** On the final build an empty save was played through 168 matches, up to commander level 18, by way of mounts, breakthroughs, an elite stage and a cleared expedition; saves carried over from 0.7.4, online play and two tabs were run too. `npm run check` passes (3,353 tests), `npm run econ` meets all 12 goals, and 9,984 screens in 13 languages at both phone sizes show no overflow. The expedition above 3600 power was set after those matches, which never got that far.

### What 0.12.2 brings

Repairs to the meta game, from the check of 0.12.1 (`META-FIX-PLAN.md`; what each part changed and measured is in `docs/meta/fix/`). The engine is still 44 and nothing new is switched on.

- **Saves.** Two tabs no longer write over each other: a tab come back to takes the newer save on every screen but a match, and one out of sight does not write over it (D567, D573, D595). A match left for another tab and finished later still wins over what that tab did.
- **Purchases.** What was bought is given once and never lost where the host confirms late, a price not read is not taken for free, and entries to paid goods show only where the host has a price (`docs/meta/fix/pay.md`). No real payment has been made yet.
- **Replaying a stage** below the player's power pays less, down to 40%; the first win and the stars pay in full.
- **The expedition's rivals** follow the player's own power as well as the rank, 80 to 136 percent of it (D555, D558), and wounds always count (D554). AI against AI, an ordinary player wins the first fight about 8 times in 10 and the fifth 3 in 10; one with everything maxed won the fifth about half the time (brought down in 0.12.3, D611).
- **Strength.** The power weights of towers, guards and razing were measured again (D589), the elite stages' rivals with them, who now wear gear, mounts and skins too (D590), and the arena's rivals from gold up are 1 to 5% stronger (D593). The economy still meets all twelve goals. A few elite stages, the ram among the mounts and the siege affix of the gear were still off (`docs/meta/fix/calib-2.md` 3.2); 0.12.3 put them right (D610, D613).
- **Look and words.** The built page now lays out the meta screens as the development server does (D594); every panel was measured upright and sideways; the terms are the same in all 13 languages.
- Not checked yet: real payments and ads, a real phone, sound, the texts by native speakers. Mounts, breakthroughs and the elite campaign were reached only from grown saves; 0.12.3 went there from an empty one.

### What 0.12.1 brings

- A panel to pick the avatar frame, behind the portrait on the commander's page, and a frame at commander level 30 (D547). The top bar shows the frame worn.
- The expedition shop sells relic shards for medals, once a day (D548). The economy still meets all twelve goals.
- An arena rival's portrait no longer shows slivers of other pictures at its sides.

### What 0.12.0 brings

- The meta game's phase 5 (`META_LEVEL` 5), the last of the plan: gear in six slots with affixes, forging and rerolling; mounts made two into one, with an egg nest; castle skins, city flags and the collection, each with a bonus.
- Rivals from gold up are stronger (D544), so the 90 day pace meets the plan again: free players at diamond I, king for those who pay. The engine is still 44.
- Not checked yet: a real phone, sound, the texts by native speakers, and what the versions below list.

### What 0.11.0 brings

- The meta game's phase 4 (`META_LEVEL` 4): five relics, the talent tree, breakthroughs with a trait for each troop, class bonuses, and the elite campaign.
- Engine 44: troop traits and the banner's squad. Replays recorded by 42 and 43 still play back; relay and collector have to be updated before the page is.
- Not checked yet: a real phone, sound, the texts by native speakers, and what the versions below list. The elite stages were measured with the standard AI standing in for the player; look at the seven stages named in `docs/meta/elite.md` first once people play them.

### What 0.10.0 brings

- The meta game's phase 3 (`META_LEVEL` 3): the shop, limited offers, the month card, the season pass, two funds and the arena's seasons. Money is taken only where the host has payments; the web build has none.
- The console's product table has to be filled before the Playgama build goes up (draft in `docs/meta/pay.md` section 7; filling it deletes every product left out).
- Not checked yet: a real payment (the steps are in `docs/meta/pay.md` section 6), and what 0.9.0 and 0.8.0 list below.

### What 0.9.0 brings

- The meta game's phase 2 (`META_LEVEL` 2): the arena with its promotion matches and tier road, the daily expedition and its shop, the day's tasks, the week's bar, the check-in and rewards for achievements.
- The arena's board needs `arena_rating` in the Playgama console before the build goes up; without it the board's button does not show.
- Not checked yet: what 0.8.0 lists below, and the win rate of the expedition's five fights.

### What 0.8.0 brings

- The meta game's phase 1 (`META_LEVEL` 1): a home with five pages, troop levels, the city, recruiting, the mine cart, rewards and a battle report after every match, the commander's levels and road. Paid goods, the arena, tasks and the rest come with later phases.
- What the player owns goes into the match (engine 43) in the campaign and quick matches only. The campaign's rivals stand with the stage; only the last quick match difficulty follows the player, above its own power.
- Not checked yet: a real phone, real ads, sound, native readers for seven languages, a live online match.

### What 0.7.0 brought

0.7.0 was built by five sessions in parallel, each on its own branch, then merged into `main`:

- **Balance, second round (D281–D288, engine 35 → 39).**
  - The comeback subsidy tops out at +60%, not +100%: the side ahead on ground at 1:30 now wins 52–55%, not 45%.
  - The map lays fewer mystery cards (weight 16 → 9; towers 28 → 33, tier-2 barracks 22 → 24): 7.7 mysteries a side a match, was 12.7.
  - The standard siege starts at 5:00, not 6:00, and adds +150% a minute against buildings, not +80%; the clock never runs out less than 3:00 after the siege. Matches that run to 8:00: 17% → 11%.
  - The ogre has 305 hp (was 284): the heavy mix averages 36%, was 26%, and all ten troops stand at 30–70% in `arena`.
  - Measured and left as they are: the epic/legendary counts and the tower count are results of winning more than causes (D282, D283), and no rule tried lifted deep comebacks without stalling matches (D287).
  - `npm run balance` runs on every core and reports ground at 1:30, `luck90` and the side that fell under 30%; `npm run arena` defaults to the 18-seed table.
- **AI levels and campaign (D331–D333, engine 40–41).** The skilled AI (L2) no longer beats the standard one: it thinks slower, is noisier and values chests at half. Against the standard AI (L3): beginner 12%, novice 25%, skilled 40% (960 matches each). The 42 stages were recalibrated on engine 41: every Normal chapter is within ±3 points of its target; Hard multiplies the rival's income by 1.08, or 1.15 where it is already at standard.
- **Codex mastery and rewards (D301–D309, D341).** Every codex entry has three tiers (seen; all its numbers; a gold rim), the codex title counts tiers (n/60), and the third tier takes about 30–50 matches. The tiers unlock 6 titles and 5 banner paints, shown on the menu's record line and on the banner. The troop beside the logo is the player's most mastered one. Two achievements for the new troops (Field Medic, Wrecking Crew; 10 → 12). The tutorial's last step and "How to play" name the healer, the ram and the tower's splash. The save is `metaV` 2 (title, paint). Telemetry has `mastery_up` and `reward_unlock` (at most 4 a match, inside the 40-event cap). The results list unlocks and tier-ups (three lines at most).
- **Readability, second round (D311–D314).** Price stickers thinned: among affordable cards, each price is written on the two nearest the camera's centre or the front, the rest show a gold coin. A squad leader's health bar is the whole squad's. A troop's bar shows only while it is being hit, for 2 s, then fades.
- **Store and docs (D321–D323).** `art/UNITS.md` and the README know the healer and the ram. `scripts/storeShots.mjs` takes 12 store screenshots (portrait and landscape) into `store/`; the 26-second trailer is kept outside the repository (`store/*.mp4` is ignored). First open at 1.5 Mbps: a return visit reaches a usable menu in 6.8 s (0.5.9: 6.7 s), a first visit the tutorial in 15.3 s (14.3 s); not fixed (`scripts/slowOpen.mjs`).

### Known misses in 0.7.0

These were measured and are known. None of them blocks the release; each is a target for the next round. Figures are AI against AI, 1000 matches, engine 39 (41 plays the same match, D332).

- **Median match 3:29** (target 3:30–4:00, D286): the stronger ogre ends matches three seconds sooner.
- **Time at the troop cap 18%** (target 20–25%, D285): it goes with the matches that stall to 8:00, and every way of raising it brought those back.
- **Deep comebacks 5%** (target 10–15%, D287): a side that falls under 30% of the ground after 1:00 (80% of matches) wins 6%. Seven rules that made it harder to push back only made more matches stall to 8:00; a fix will need a faster end to the siege as well.
- **More epic and legendary barracks, counted over the whole match, wins 78–83%** (D282): mostly a result of winning. Counted at 1:30, before the match is decided, it is 63 / 56 / 52% (epic+legendary barracks / legendary barracks / epic+legendary from mysteries), inside the target.

## Rules every change keeps

- **`npm run check` passes before every commit.** It runs both typechecks (the browser code, and the erasable TypeScript that Node runs: relay, collector, scripts), every test, the file-length check, the class check, and a web build weighed against the limits in `scripts/bundleBudget.mjs` (D684). CI runs the same.
- **No file under `src/`, `scripts/` or `server/` is over 500 lines**, test files included. Split a file by what it does instead of raising the limit.
- **Each feature is a class of its own, one class per file.** No partial classes (a top-level function taking an instance of a project class), no module-level `let`. `npm run check:classes` enforces it; see `ENGINE.md`, **Classes**.
- **The sim is deterministic.** `src/sim/` uses integers only, with no DOM, clock or `Math.random`; `determinismLint.test.ts` enforces it. `hashState` (`src/sim/hash.ts`) throws on a float, and on `undefined` in tests and the dev build (a shipped build hashes it like null and warns once), so either one fails loudly instead of desyncing two phones.
- **A change that alters a replay's outcome bumps `ENGINE_VERSION`.** Then regenerate `src/sim/golden.json` (`UPDATE_GOLDEN=1 npx vitest run src/sim/golden.test.ts` prints the new values). Campaign calibration (`npm run campaigntune`) and balance runs from an older engine no longer count, so rerun them. A replay from a version `playable()` does not name is skipped by `npm run replays`, not played wrong.
- **Face-down cards stay hidden.** Nothing hints at what is under a card, and the AI sees only its own face-up cards. Planning comes from what is visible on the map (events). See `GAMEPLAY.md`.
- **The relay is untrusted ground.** It stamps one command per seat per frame and caps each seat's commands. It takes only checkpoint hashes the clock has reached. It limits each address's sockets and rooms and each socket's message rate. Rooms nobody joins close after 10 minutes. See `ENGINE.md`, **Lockstep netcode**.
- **On Playgama, keep data in the Bridge's storage only.** No `localStorage` or `sessionStorage` on the portal. The Bridge's mock and the QA tool report the platform as `web`, so a check must look for the Bridge itself (`playgamaBuild()` in `src/app/host.ts`).
- **Views animate on the dt they are handed** (it follows the sim's pace and is 0 while paused), with easing from `src/view/ease.ts`. Shake, bounce and slide obey `motion.reduce()` (`src/view/motion.ts`); fades and colour changes stay.
- **The 13 language files (`src/app/lang/*.ts`) move together.** A new key goes into every file, right after the keys of its own group. A meta system's words are its own thirteen files in `src/app/meta/<system>/lang/` instead.
- **The meta game (`src/app/meta`, docs/meta/core.md) shows only the phases up to `META_LEVEL`** (`metaGate.ts`; 1 since 0.8.0, 2 since 0.9.0, 3 since 0.10.0, 4 since 0.11.0, 5 since 0.12.0): a later phase's system shows, gives, saves and counts nothing, whatever the save holds. Goods change only through `Wallet`, time is read only from `MetaClock`, and the tutorial, the daily challenge and online never carry a loadout.
- **Before 0.8.0 (`META_LEVEL` 1) goes out anywhere, update the relay and the collector:** older ones drop the loadout from a replay. After it, no going back to 0.7.x: the old code throws the meta save away.
- **Art is built by script in Blender** (`tools/art3d`), by the rules in `art/STYLE.md`. After a model changes, run `audit.py <name>@all` on every frame before packing the atlas.
- **Every design decision gets a numbered entry in `DECISIONS.md`**, with what was changed, where, and why.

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
| [DECISIONS.md](DECISIONS.md) | Every design decision, D1 on, numbered, with the change and its reason. | current, append-only |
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
