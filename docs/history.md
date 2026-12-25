# Hexfront Rush — history of the versions

What each version up to 0.12.4 brought, moved out of [STATUS.md](../STATUS.md) with 0.12.5. Nothing here is kept current: it says how things stood when it was written. The reasons are in [DECISIONS.md](../DECISIONS.md).

## Since 0.7.0 (0.7.1: on the web and the current Playgama page)

- **Win by razing every building (D343, engine 42).** A side loses when its last building (castle, mine, tower or barracks) falls; the castle is one building among them. When the castle falls the match goes on: its guard is gone for good, both sides see a banner, and troops march on the nearest building left. The 8:00 clock and its tile count are unchanged. AI against AI (200 matches): median 3:55 (was 3:26), 12.5% run to the clock (was 11.5%); a castle falls in 87% of matches and its side holds on a median 0:19 more and wins 1%. The AI ladder and the campaign chapters stay within noise of D332/D333; the par of 1-7 and 4-6 went up 15 s.
- **More price stickers, barracks level on the helmet (D342, view only).** Every affordable card within 2.5 tiles of the camera's centre shows its price; beyond that each card kind keeps two numbers (was two per price, so mines and level-2 barracks shared theirs). The folded coin is larger. A barracks helmet has no spike at level 1, one at level 2 and a crown of three at level 3.

## What 0.12.4 brings

Two repairs on top of 0.12.3 (`docs/meta/fix/0.12.4.md`); engine, save and texts are unchanged.

- **Purchases.** One purchase is told from another by both of the host's names for it, `orderId` and `externalId`, and what is bought for good goes by the save alone (D622). On a host that numbers every purchase the same, as the QA tool does, the second one was paid for and not given.
- **Settings.** The language box has its own look back; a style of the codex with the same name had overwritten it (D623).

## What 0.12.3 brings

What the check of 0.12.2 left open (`docs/meta/fix/0.12.3.md` has every number and what is still open). The engine is still 44; the save gains one field, `meta.pay.late`.

- **Purchases and tabs.** The promotion offer waits instead of being lost where payments are not open yet (D597). A tab that finds its goods already given by another tab takes that tab's save before it writes (D598). The note about goods that arrived late survives a reload (D601).
- **Ads** have a time limit of their own, so a host that never answers no longer holds the button (D600).
- **Strength.** The ram, the lizard and two gear affixes are back in line with the rest (D610). Elite stages are measured on their own map, the one the player plays: all 42 now lie between 46% and 59% (18,000 matches, 25 stages have a new rival) (D613). The expedition's fifth fight for a player with everything maxed is won 37% of the time (about half before), and nothing changes below 3600 power, which a free player has not reached by day 90 (D611).
- **Pay.** The three limited offers give fewer crowns and more gems and plans: a big spender's troops are 2.3 times as fast as a free player's at day 7 (3.5 before) and 1.9 at day 30 (D612).
- **Look.** The whelp's ring of fire and four other trait effects are easier to see (D605, D606); parts that are not panels are now measured for overflow too (D607).
- **Names.** Nicknames on the boards that swear, in any of the 13 languages, show as "Player" with place and score kept (D620), and the arena's rivals use only our own list of names, never a real player's (D621).
- **Checks.** On the final build an empty save was played through 168 matches, up to commander level 18, by way of mounts, breakthroughs, an elite stage and a cleared expedition; saves carried over from 0.7.4, online play and two tabs were run too. `npm run check` passes (3,353 tests), `npm run econ` meets all 12 goals, and 9,984 screens in 13 languages at both phone sizes show no overflow. The expedition above 3600 power was set after those matches, which never got that far.

## What 0.12.2 brings

Repairs to the meta game, from the check of 0.12.1 (`META-FIX-PLAN.md`; what each part changed and measured is in `docs/meta/fix/`). The engine is still 44 and nothing new is switched on.

- **Saves.** Two tabs no longer write over each other: a tab come back to takes the newer save on every screen but a match, and one out of sight does not write over it (D567, D573, D595). A match left for another tab and finished later still wins over what that tab did.
- **Purchases.** What was bought is given once and never lost where the host confirms late, a price not read is not taken for free, and entries to paid goods show only where the host has a price (`docs/meta/fix/pay.md`). No real payment has been made yet.
- **Replaying a stage** below the player's power pays less, down to 40%; the first win and the stars pay in full.
- **The expedition's rivals** follow the player's own power as well as the rank, 80 to 136 percent of it (D555, D558), and wounds always count (D554). AI against AI, an ordinary player wins the first fight about 8 times in 10 and the fifth 3 in 10; one with everything maxed won the fifth about half the time (brought down in 0.12.3, D611).
- **Strength.** The power weights of towers, guards and razing were measured again (D589), the elite stages' rivals with them, who now wear gear, mounts and skins too (D590), and the arena's rivals from gold up are 1 to 5% stronger (D593). The economy still meets all twelve goals. A few elite stages, the ram among the mounts and the siege affix of the gear were still off (`docs/meta/fix/calib-2.md` 3.2); 0.12.3 put them right (D610, D613).
- **Look and words.** The built page now lays out the meta screens as the development server does (D594); every panel was measured upright and sideways; the terms are the same in all 13 languages.
- Not checked yet: real payments and ads, a real phone, sound, the texts by native speakers. Mounts, breakthroughs and the elite campaign were reached only from grown saves; 0.12.3 went there from an empty one.

## What 0.12.1 brings

- A panel to pick the avatar frame, behind the portrait on the commander's page, and a frame at commander level 30 (D547). The top bar shows the frame worn.
- The expedition shop sells relic shards for medals, once a day (D548). The economy still meets all twelve goals.
- An arena rival's portrait no longer shows slivers of other pictures at its sides.

## What 0.12.0 brings

- The meta game's phase 5 (`META_LEVEL` 5), the last of the plan: gear in six slots with affixes, forging and rerolling; mounts made two into one, with an egg nest; castle skins, city flags and the collection, each with a bonus.
- Rivals from gold up are stronger (D544), so the 90 day pace meets the plan again: free players at diamond I, king for those who pay. The engine is still 44.
- Not checked yet: a real phone, sound, the texts by native speakers, and what the versions below list.

## What 0.11.0 brings

- The meta game's phase 4 (`META_LEVEL` 4): five relics, the talent tree, breakthroughs with a trait for each troop, class bonuses, and the elite campaign.
- Engine 44: troop traits and the banner's squad. Replays recorded by 42 and 43 still play back; relay and collector have to be updated before the page is.
- Not checked yet: a real phone, sound, the texts by native speakers, and what the versions below list. The elite stages were measured with the standard AI standing in for the player; look at the seven stages named in `docs/meta/elite.md` first once people play them.

## What 0.10.0 brings

- The meta game's phase 3 (`META_LEVEL` 3): the shop, limited offers, the month card, the season pass, two funds and the arena's seasons. Money is taken only where the host has payments; the web build has none.
- The console's product table has to be filled before the Playgama build goes up (draft in `docs/meta/pay.md` section 7; filling it deletes every product left out).
- Not checked yet: a real payment (the steps are in `docs/meta/pay.md` section 6), and what 0.9.0 and 0.8.0 list below.

## What 0.9.0 brings

- The meta game's phase 2 (`META_LEVEL` 2): the arena with its promotion matches and tier road, the daily expedition and its shop, the day's tasks, the week's bar, the check-in and rewards for achievements.
- The arena's board needs `arena_rating` in the Playgama console before the build goes up; without it the board's button does not show.
- Not checked yet: what 0.8.0 lists below, and the win rate of the expedition's five fights.

## What 0.8.0 brings

- The meta game's phase 1 (`META_LEVEL` 1): a home with five pages, troop levels, the city, recruiting, the mine cart, rewards and a battle report after every match, the commander's levels and road. Paid goods, the arena, tasks and the rest come with later phases.
- What the player owns goes into the match (engine 43) in the campaign and quick matches only. The campaign's rivals stand with the stage; only the last quick match difficulty follows the player, above its own power.
- Not checked yet: a real phone, real ads, sound, native readers for seven languages, a live online match.

## What 0.7.0 brought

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

## The state table as of 0.12.4 (2026-12-24)

Which build went where and when, with archive ids and commits.

| | |
|---|---|
| Version | **0.12.4** on the branch `fix-0.12.3-names`: 0.12.3 (D597–D614, with the name filter D620, D621) and two repairs, D622 and D623. 2026-12-24, **not pushed and not merged into `main`**, not uploaded; the Playgama archive of 0.12.3 is up, not published. **0.12.2** on `main`, pushed 2026-12-24 (70b37aab, CI 51554640315 green) and **live on the web build** (merged from `fix`; `package.json`; all five phases of the meta game, `META_LEVEL` 5, D546, and the repairs after the check of 0.12.1, D549–D596); its Playgama archive is up but not published. **Pushing `main` publishes the web build**; a relay or collector someone runs by hand must be on the same engine (D542), none is hosted today. The versions before it are commits on the way there: 0.8.0 (phase 1, D537) a6b2573, 0.9.0 (phase 2, D539) 977a2c7, 0.10.0 (phase 3, D540) a138430, 0.11.0 (phase 4, D542) 0b40a2b, 0.12.0 (phase 5, D546) 02f93cc, 0.12.1 (D547, D548) 83c595c. The Playgama page is still 0.7.3; a build names itself `<version>+<commit>` (`scripts/buildId.mjs`). |
| Engine | **`ENGINE_VERSION` 44** on `main` and the web build: loadouts (D370–D374), breakthrough traits, the banner and `lead` (D480–D485). A match without them plays tick for tick as on 42, so the campaign's calibration still counts, and 44 plays the replays of 42 and 43. The Playgama build online is still on 42, since D343 (a side loses when its last building falls, not its castle). The web build serves 44 since 2026-12-24 (70b37aab; 42 from 2026-12-17), the current Playgama page serves 42 since 0.7.1 (2026-12-17T11:43Z; 0.7.3 since 2026-12-20T10:39Z); the other Playgama app is still on 35. 0.7.0 moved it 35 → 41: D281–D286 (balance, 36–39), D331–D332 (AI, 40–41); the campaign was recalibrated on 41 (D333) and checked again on 42 (D343). A replay or an online peer from another engine version is refused, as before. |
| Latest decision | **D623**, on `fix-0.12.3-names`: 0.12.4 (D622, D623), listed under "What 0.12.4 brings". Before it **D621**, on the same branch: 0.12.3 (D597–D614, D620, D621), listed under "What 0.12.3 brings". Before it **D596**, on `main` and the web build: 0.12.2, the repairs of `META-FIX-PLAN.md`, D549–D596, listed under "What 0.12.2 brings". Before it **D548**: 0.12.1, medals buy relic shards, with **D547** (the player picks the avatar frame; one more at commander level 30). Before it **D546**: 0.12.0, the meta game's phase 5 switched on (gear D510–D514, mounts D515–D519, skins and the collection D520–D525), with **D544** (rivals from gold up are stronger, king 2.40 → 3.30) and **D545** (all of phase 5 together measured). Before it **D542** and **D543**: 0.11.0, the meta game's phase 4 switched on (engine 44 D480–D489, relics D490–D494, talents D495–D499, breakthroughs and class bonuses D500–D504, the elite campaign D505–D509), with D543: what a side starts with brings its own `lead`, a smaller cup, new power weights. Before it **D541**: new colours for three arena grounds. Before it **D540**: 0.10.0, the meta game's phase 3 switched on (payments D450–D454, the shop D455–D463, the season pass and funds D465–D471). Before it **D539**: 0.9.0, the meta game's phase 2 switched on (the arena D420–D430, the expedition D435–D439, the tasks D440–D445, avatar frames D538). Before it **D537**: 0.8.0, phase 1 switched on. It is D351–D418 and D530–D537: core D351–D359, screens D360–D364, loadouts and their weights in the engine D370–D379, troop levels D380–D384, the city D385–D389, recruiting D390–D394, the mine cart D395–D399, match rewards D400–D404, the commander D405–D409, the home D410–D418, the economy D530–D536. On `main` **D350** (the store pictures and trailer shot again on 0.7.4; `storeShots` takes only a match the player wins and ends the trailer where the last building falls; scripts and `store/` only, nothing uploaded). Before it **D349** (`load_stage` events for the start's stretches, `bridge.gameVersion` set before `initialize()`), with **D348** (the opening as the player had it: `first_frame`, `seen_3s`/`seen_10s`, `first_pointer`, `frame_stall`/`frame_resume`, `early_beat`, the canvas's share in view) and **D347** (`game_ready` goes out with the first frame the loading screen is not over, or by the clock on a visible page that draws none, `ReadySignal`; "Tap to continue" over a match a host's pause holds, `PauseHint`). All three are 0.7.4: telemetry and two fixes, no change to the tutorial or the rules; written 2026-12-20, committed 2026-12-21 with D350, not pushed, not uploaded (the Playgama connector was signed in to the other organization that day, so neither the archive nor the media could go to the current app). Before them **D346** (the corner speaker is the switch for all sound, `SoundSwitch`), D345 (atlas pages go up to the GPU under the loading screen, `gpu_warm`) and D344 (the audio chain is built while loading, `audio_open`): 0.7.3, on the Playgama page since 2026-12-20T10:39Z (archive `cmxvnhfqf8a6hgy0hm05uqsrm`, QA self-check 59/59) and on the web since main b1754b0. Before them D343 (win by razing every rival building). 0.7.0 is D281–D341; 0.6.0 was D201–D272 (telemetry, readability, balance rework, codex, the healer and the siege ram). All of them are in `DECISIONS.md`. |
| Web | `hexfront.gamestao.com`, published by CI from every push to `main` that passes (`.github/workflows/ci.yml`). |
| Playgama | Two apps, one per console organization; the connector is signed in to one or the other, and the zip's Bridge SaaS `publicToken` must be the id of the app it goes to (`PLAYGAMA_APP_ID=<id> npm run build:playgama`, default `cmxbtngh31wl8il0hvbomt0ba`). **Current: `cmwq4eogl1fwnjx0itl9z8wfb`**, the owner's choice from 2026-12-17 because that account has the traffic bonus. Its qualification page `playgama.ai/play/qlkukwuoqdopnt` serves 0.7.3 / engine 42 since 2026-12-20T10:39Z (archive `hexfront-rush-0.7.3-engine42` `cmxvnhfqf8a6hgy0hm05uqsrm` PASSED, Bridge 2.5.3; release `cmxvprau48io8gy0h66mq6sem`); 0.7.1 was there 2026-12-17T11:43Z–2026-12-20T10:39Z (archive `cmxrho1h9301ali0hfa2j88s2`), 0.7.0 10:24Z–11:43Z before it; 0.12.2 / engine 44 was uploaded 2026-12-24 (archive `hexfront-rush-0.12.2-engine44` `cmy1d8sxi1py8mw0hnvhzz8f6`, build `0.12.2+9f89500`, 10 546 462 bytes, PASSED, Bridge 2.5.3) and never published; 0.12.3 / engine 44 (with the name filter) followed the same day (archive `hexfront-rush-0.12.3-engine44` `cmy1o2z4m0ho0gp0h4gwmr5t8`, build `0.12.3+a6afd36`, 10 552 204 bytes, PASSED, Bridge 2.5.3) and is **not published**, the page still serves 0.7.3; its QA self-check (agent mode, 2026-12-24) gave 59 passed, 1 failed, 1 left to the owner (`category:sensitive`: recruiting is a random draw for gems that money can buy), 13 not applicable. The failure is `payments:nonconsumable:reward`: the QA tool gives every purchase the same `orderId`, the game takes the second one for the first and gives nothing (a consumable is then lost, `no_ads` arrives after a reload); fixed in 0.12.4 (D622), which has not been through QA; boards `campaign_stars`, `daily_wins` and `arena_rating` and the 18 products (`docs/meta/pay.md` section 7) are in the console, covers done; the free traffic run `cmxrf1c5b2pn1li0hk3yalk3j` (the owner turned it on, about 50 plays) runs 2026-12-17T10:27Z–2026-12-20T10:27Z, so its first 75 minutes went to 0.7.0; one referral bonus (about 75 plays) is left; screenshots and trailer not uploaded (shot again on 0.7.4, D350: 12 pictures in `store/`, the trailer in `D:\new\archive\store-0.7.4`, seed 6, the player wins). The other app `cmxbtngh31wl8il0hvbomt0ba` (page `playgama.ai/play/2r4yystv4larr5`) stays on 0.6.0 / engine 35. Moderation needs a person to pass the console's QA tool first. |
| Online | No relay is hosted (checked 2026-12-24: `hexfront.gamestao.com` is static files, `/ws` and `/r` answer 404, and the collector's `hf.gamestao.com` does not answer). `server/relay.ts` runs by hand (`npm start`) and serves the game beside it; elsewhere online is hidden unless the page is opened with `?server=`. The Playgama build has no relay (online is hidden there unless the page is opened with `?server=`). |
| Replay collector | Built and tested (`server/collect.ts`, `server/deploy/`), **not deployed**; the Playgama build sends no replays. |
