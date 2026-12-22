# Hexfront Rush — core gameplay spec

An original 1v1 real-time territory battle on a portrait hex map. It is derived from the mechanics observed in `D:\new\archive\ref`, with its own name, art and units. The long game outside the matches is a unit codex (what the player has fielded, built and taken) and cosmetics the campaign's stars unlock (quick-match boards, banners); none of it touches the balance. Ranks and paid rewards are out of scope for this test build.

## Match flow
1. **Intro:** show a map overview, count down 3-2-1, then "FIGHT!".
2. **Every building or the clock (D148, D343):** a match ends when a side has not a building left (it loses: castle, mines, towers and barracks all count, a mystery's barracks and a stage's free ones too; troops and the guard do not) or when the map's time limit runs out. The castle falling is not the end: its gold and its guard go with it for good, and the side plays on with what it has left, still flipping cards next to its tiles. A banner tells both sides ("Your castle fell! Hold your other buildings" / "Enemy castle down! Raze the rest"); the results say "Every enemy building destroyed!" / "All your buildings have fallen!". The limit is `min(8:00, siege + 4:00)` by default, never less than siege + 3:00 (D285), at most 60:00; a stage may set its own (`Stage.limit`, shown in the briefing when it is not 8:00). The HUD shows the time left (gold in the last minute, a red beat in the last ten seconds). Before D148, with no limit, half of 1008 campaign matches ended by 2:39 and nine in ten by 6:09, and of those that ran past 8:00 the side ahead on tiles at 8:00 nearly always went on to win: the clock settles what the castle would have, only sooner. (Before D343 the castle alone decided it.)
3. **Siege:** from 5:00 on (D285; a stage may set its own), every minute both sides' troops hit buildings 150 % harder and the troop cap rises by 10 ("SIEGE!" banner, a "siege +N%" tag by the clock). It is the same for both: the side with more and better barracks fills the new room first and breaks through.
4. **Time up:** at the limit the side holding more tiles wins. On an even split the sim ends with no winner (`TEAM_NONE`, logged as `drawn`), and the app credits it as a win to both sides (D150, `src/app/outcome.ts wonMatch`): stars, daily wins, achievements and the result screen all count it as a win, with the subtitle "level on tiles, a tie counts as a win". The player cannot steer their troops, so a dead-level board at the bell is luck. A match ended by the clock shows a second, narrower band under "Victory!/Defeat" saying why. (The old 25:00 stalemate valve is gone: the limit replaced it.)
5. **Results screen:** shows the outcome and both tile counts. "Play again" leads to an interstitial ad. "Watch replay" plays the match back (speed button 1×/2×/4×/8× beside the exit flag; the flag goes back to the menu).
6. **Replays:** solo matches are sent anonymously to the relay so the game can be tuned from real play. A menu switch turns this off, and online matches are recorded by the relay itself. See ENGINE.md, **Replays**.

## Map
- Hex grid, pointy-top, 13 columns × 25 rows (325 tiles). Castles sit on row 4 (red) and row 20 (blue), each with 4 rows of back yard behind it, so the front line is about 16 rows deep.
- The layout is mirrored top/bottom so both sides are fair.
- Obstacles (trees, rocks, cacti, ice) block movement. Each map is built from a template, not scattered noise:
  - groves in the back corners;
  - two wall segments a few rows before the middle, leaving a centre lane and two side lanes (sometimes with a hook);
  - a centre island (a ridge, a column or three rocks);
  - 2–4 field groves in the open ground.

  The castle and every tile within 3 steps of it stay clear. The map is checked for connectivity and keeps 7–20 % obstacles.
- **Camera:** the play view shows about 11 hexes across and 17 rows. The intro opens on the enemy castle and pans home; after that the camera stays where the player puts it: drag the map, scroll the mouse wheel or hold WASD / the arrow keys. It never leaves the map. The menu's AI demo shows the whole map.
- **Play zoom:** a small screen shows about 7 hexes across or 8.5 rows down, whichever runs out first, so a troop stays readable on a phone. A bigger screen does not draw those cells bigger: no cell is drawn wider than 60 px, and the extra room shows more of the board instead (about 13 of the 25 rows at 1280x720, 20 at 1920x1080). Troops keep their size relative to their cell.
- **Overview:** the map is only a little bigger than the play view, so there is no minimap. The magnifier button (top right of the play area), Space, a pinch or Ctrl + the wheel (a trackpad pinch) zoom out to the whole map; tapping the map there zooms back in on that spot (a pinch out, Ctrl + wheel up, Space or the button again also come back). Cards cannot be flipped in the overview: a tap only zooms in. Where the whole map fits at play zoom (a large screen) the button does not show.
- **Edge markers:** at play zoom, markers on the edge of the play area point at what is off screen; tapping one glides the camera there. Every map event still waiting has a quiet marker with its icon (gold rim for gold, rarity colour for troops). Things that just happened off screen ping a bright marker for about 3 s: an event claimed (gold when you took it, red when the rival did), your castle under attack (at most every 5 s), a building lost (red) or destroyed (gold), and an epic or legendary barracks the rival raised.
- Each match picks one of three themes: Meadow, Desert or Snow. Snow's neutral ground is a grey-white a step darker than the pieces, so the white trees, chests and price tags stand out on it.
- Each player starts with a castle and the 6 cards around it. Blue's castle is at the bottom, red's at the top. Each player always sees their own castle at the bottom: the red player's view is mirrored top to bottom.

## The player's move: flipping cards
- The player has no avatar. The **only** action is tapping a card.
- Cards (offers) stand on the free tiles next to the tiles the player has flipped (the castle counts as flipped) that the rival does not hold, each showing what it builds and its price. An affordable card has a breathing gold rim; one you can't afford is grey with its price faded (not red: red is the rival's colour). Among the cards you can afford, every card within about 2.5 tiles of the camera's centre shows its price, and beyond that each kind of card (mine, tower, each barracks level, mystery) shows it on its two nearest the centre or the front; the rest show a gold coin, and those you can't afford a grey one (D311, D342). A barracks card's helmet shows its level: plain at level 1, one spike at level 2, a crown of three at level 3 (D342).
- Tapping an affordable card flips it and the building appears on that tile. Tapping one you can't afford shakes the gold pill.
- **Every flip opens the tiles around it,** whatever the card gave, a mystery that gave nothing included: the free tiles next to it turn face-up as new cards. The ground around it is claimed only by a building or by a mystery that gave something; an empty mystery takes its own tile and no more (D223). A flipped mystery tile is spent (its card does not come back). A building that falls closes its tile again, so the tile gets a card again if it is next to another flipped tile.
- **Ground:** the colour on a tile says whose it is, and **you may only put a card on your own ground or on no-man's-land** — never on ground the rival holds. Ground changes hands three ways: a new building claims the neutral tiles around it, a troop claims every tile it walks over, and razing a building takes the tile it stood on. All three also **push the rival's claim off the bare ground around them**, back to no-man's-land, so the front keeps moving — the colour first, the card after. A tile with a building or a rock on it is not bare and is never pushed: that ground stays theirs until it is razed. The push reaches one hex, and from the siege on it grows a hex a minute up to three, which is what ends a long match.
- A drag of more than 10 px moves the camera instead of tapping.

## Castle and guard
- The castle works like a built-in gold mine: +10 gold every 3 s, shown by a coin timer on the castle. It has 3000 HP and does not shoot.
- Each castle has a **guard**, a knight the player does not control:
  - wanders at random among the tiles up to 2 steps from the castle, pausing a moment at each: it picks a spot ahead of the castle 6 times as often as one behind it, and one level with it 3 times as often, so it spends about 80% of the time in front, 15% at the sides and 5% behind;
  - walks around the castle, not through it;
  - claims the tiles it walks for its team, as troops do (not rocks, not tiles under an enemy building);
  - turns on any enemy troop that comes within reach of home and shoots bolts (320 HP, 14 damage every 0.7 s, range 2.4 tiles);
  - never steps further than 2.8 tiles from the castle (the dashed circle);
  - regenerates out of combat, and comes back at the castle 12 s after it falls; once the castle itself has fallen it falls with it and never comes back (D343).

## Economy and building
- **Gold:** start with 60.
  - The castle gives +10 every 3 s.
  - Each gold mine gives +10 every 5 s.
  - Map events (below) pay gold or troops to whoever first flips their card or a card next to them.
- **Offers:** every free tile next to a tile you have flipped becomes an offer (a card) with a type and price, unless the rival holds it. Tapping a card you can afford builds it. When you can't afford a card its sticker turns a darker, duller colour; it stays solid, and a troop standing on it is drawn over it (D165).
- **Falling behind pays (the first five minutes):** count the tiles. Past a slack of 3 tiles behind, each further tile makes your mines and your castle pay **+8 % more** (up to +60 %, D281; shown as a green `+N +X%` over the mine; D225). It fades out linearly and is gone by 5:00 — the comeback window is the part of a match still being played for. It is the trailing side's only outlet: prices themselves never move (below).
- **Network:** every flip, a building or a mystery, extends your network and reveals the offers around it.
- **Fixed prices:** a price is a property of the ground, not of what you already own. Every card costs the same at minute one and at minute ten, and the same to both sides, all match long. Three grades of land (50 / 100 / 200) and a 35 gamble: what the dearer ground buys is **better odds**, and the odds are the only thing the price promises.

| Offer | Price | Effect |
|---|---|---|
| Gold mine | 50 | +10 gold every 5 s |
| Watchtower | 100 | Shoots enemies within 2.8 tiles (22 dmg every 0.8 s); each shot also hits every enemy within 0.8 tiles of the target (D222) |
| Barracks I (first-grade land) | 50 | 80 % common, 20 % rare |
| Barracks II (second grade) | 100 | 15 % common, 55 % rare, 30 % epic |
| Barracks III (third grade) | 200 | 20 % rare, 40 % epic, 40 % legendary |
| Mystery "?" | 35 | 60 % nothing (D223: an empty one takes only its own tile, not the ground around it). A squad that sets off at once: 10 % three common units, 12 % two epic, 4 % two legendary. A barracks on the tile that trains for good: 9 % rare, 4 % epic, 1 % legendary |

- **Barracks:** a barracks trains one unit type on a fixed timer for the rest of the match (each unit its own: 5–9 s common and rare, 13–14 s epic, 24–25 s legendary). Each troop sets off the moment it comes out of the door; there is no gathering or wave any more (D148). A team can have at most 80 troops alive; at the cap a barracks waits with its timer full (grey), and a freed slot goes to the rarest troop waiting. Mystery troops come on top of the cap and set off at once. A barracks from a mystery is a barracks like any other: it claims the ground around it and counts toward the barracks quest. A card shows what you rolled (the unit, its rarity, and whether it is a squad marching now or a barracks); a legendary roll gets a full banner.

## Card layout (cardLayout.ts)
Every card on the map is laid out when the match starts, from the match seed: the same seed is the same map, card for card (the tutorial always plays seed 2). The layout is made for blue and mirrored for red, so both find the same cards at the same distance from their own castle. Cards stay face-down until they are next to a tile you have flipped, so finding the good ones is luck and the way you spread is the plan.

Zones count hex distance from your own castle:

| Zone | Distance | Gold mines | Second-grade land | Third-grade land |
|---|---|---|---|---|
| Home | 1–2 | 2 | 0 | 0 |
| Near | 3–4 | 3 | 1 | 1 |
| Middle | 5–7 | 3 | 2 | 1 |
| Far (enemy half) | 8+ | 3 | 2 | 1 |
| **Cap per match** | | **11** | **5** | **3** |

- The six cards around the castle always hold a mine, a Barracks I and a mystery (in a seeded order); that mine is one of the home zone's two.
- Mines never stand next to each other, and the dearer grades of land keep apart the same way.
- The quota spots plant the ground itself: a third-grade spot shows a **Barracks III card (200)**, a second-grade spot a **Barracks II card (100)**. The dear ground is ground you have to walk to — and the price on the card is the whole promise, so nothing is hidden behind a cheap one.
- Every other tile gets a filler card by weight: tower 28, Barracks I 34, Barracks II 22, mystery 16 (third-grade land is quota-only). What a filler barracks trains is rolled from its own card's odds, with the layout.
- A mystery is still a gamble: what it gives is rolled when it is flipped (luck, below, leans it the losing player's way).
- A tile that comes free again after its building fell (rubble) gets a fresh filler card, never a mine or third-grade land: a lost mine is gone for good.
- The map events are laid out with the cards, from the same stream after them (so adding them moved no card): see Map events.
- Numbers from 300 AI-vs-AI matches (before the map events): per side, 4.2 of the 11 mines are seen and 3.8 flipped; 1.6 of the 7 jackpot barracks are seen and 0.9 built. The side with more mines at 1:30 wins 70 % (81 % before the layout), the side with more epic+legendary barracks 89 %, more mystery jackpots 72 %; 30 % of winners were behind on tiles (under 40 %) after the first minute.
- Mystery barracks (120 AI-vs-AI matches, with the map events): about 1.7 barracks per side per match come from mysteries (14 % of mystery flips). Matches run as long as before (median 3:36), and they open a way back: the side with more epic+legendary barracks from the cards won 83 % (94 % without them), the side with more mystery barracks 76 %.

## Map events
Events stand on the map from the start, face up for both players: the one thing a player can plan a route toward. The cards stay hidden; an event says nothing about the card under it. The first team to flip the card on an event's tile, or on any of the six tiles around it (a building or a mystery, at any price), claims it (D166); a troop walking over it does not. Not across the border: an event on the rival's ground cannot be taken, from its tile or from beside it. One flip next to two events takes both.

| Event | Look | Reward |
|---|---|---|
| Chest | a chest | +60 gold |
| Hoard | a big chest under a heap of coins | +150 gold |
| Camp | a tent with a blue (rare) pennant | 3 rare troops of one kind |
| Warband | a big red tent with a purple (epic) banner | 2 epic troops of one kind |

- **Where (EVENT_LAYOUT, rules.ts):** each side has its own, mirrored for red: a chest in the near zone, a chest and a camp in the middle zone. The middle row holds a hoard and a warband, as far from one castle as from the other: a race. Events keep 3 tiles apart (mirrors included) and never stand on rocks; the same seed puts them in the same place.
- **Troops** from a camp or a warband set off at once and come on top of the troop cap, like a mystery's.
- **On screen:** on free ground an event stands full size and bobs, on a straw-coloured plinth with a cream rim, in a slowly breathing pool of warm light; the ground litter round it is cleared, and on the meadow the litter and the rocks are cooled so warm and light means a reward (D167). Once you have a card on its tile it shrinks to a badge on the card's corner. Claiming one shows "+60 gold" with flying coins or the troops' card; when the rival gets there first, "Rival got there first".
- **AI:** a card on an event's tile or next to it is worth the event too (gold/2, or per troop 8/15/30/50 by rarity), and a card up to 2 tiles short of that a share of it; events on the rival's ground are skipped, so the AI paves toward events without dropping its economy.
- Numbers from 300 AI-vs-AI matches: per side, 1.3 of 2 chests, 0.6 of 1 camp and 0.3 each of the hoard and warband are claimed; 3.1 of the 8 events are left at the end. The middle row is claimed at 2:47 median (p90 4:12). The side with more event worth won 76 %, which is partly cause and partly effect (the side ahead reaches the middle first). Median length 3:44; 34 % of winners were behind on tiles after the first minute (30 % before the events).

## Units

| Rarity | Unit | Role | hp / dmg per hit / seconds per hit / range (tiles) / train time (s) |
|---|---|---|---|
| Common | Militia | Melee swarm: cheap bodies that drown the slow heavy melee (ogre, shieldbearer) | 81 / 12 / 1.0 / 0.9 / 6 |
| Common | Slinger | Short range: a cloud of stones that brings down a colossus | 59 / 8 / 1.0 / 1.9 / 5 |
| Rare | Shieldbearer | Tanky melee, holds the line against light troops | 193 / 11 / 1.1 / 0.9 / 9 |
| Rare | Bowman | Ranged tank-hunter: goes for the big troops within 3.5 tiles | 59 / 17 / 1.1 / 2.4 / 8 |
| Rare | Healer | Support: heals the most hurt friend within reach 15 hp a cast, walks to a hurt friend within 4 tiles, only fights when no one is hurt; carries 10 casts, then fights like any troop (D261) | 87 / 11 / 1.1 / 2.0 / 8 |
| Epic | Ogre Brute | Heavy melee | 305 / 20 / 1.4 / 1.0 / 14 |
| Epic | Storm Adept | Long-range splash caster, hunts the big troops within 4 tiles | 123 / 19 / 1.4 / 3.0 / 13 |
| Epic | Siege Ram | Walks past troops (it only stops for one within 0.8 tiles) to the nearest building within 5 tiles; three times damage to buildings (D262) | 235 / 28 / 1.5 / 1.0 / 14 |
| Legendary | Stone Colossus | Huge HP, double damage to buildings | 674 / 29 / 1.6 / 1.1 / 25 |
| Legendary | Flame Drake | Fast, ranged splash | 253 / 15 / 0.8 / 2.2 / 24 |

- **Big troops** are those with 250 hp or more (ogre, colossus, drake; the siege ram is kept under it, D265). A hunter walks past nearer enemies to reach one, which is its strength against heavies and its weakness against a swarm (D221).
- **Even production** (a squad's worth of each, the same training time; `npm run arena`, D221): no unit wins more than 70 % or less than 30 % of its pairings on average, and no mix of seven (rush, line, heavy, magic, mixed, mend, siege) wins every pairing.
- **Barracks draw:** a flipped barracks draws its troop from its rarity by weight: 4 each, 3 for the healer and the siege ram (D263).
- **Marching:** units follow a flow field towards the enemy castle and flip every tile they walk over; once that castle has fallen, a field towards the nearest enemy building left (D343).
- **Targets:** units stop to fight enemy units and the castle guard within aggro range, then hit enemy buildings.
- **Destroyed buildings:** they leave rubble, and the tile goes to the attacker.
- **Health bars:** a troop's bar shows only while it is being hit: it stays 2 s after the last hit, then fades in 0.4 s (D313). Troops of one kind on one tile stand as a squad with a `×n` tag, and the leader's bar is the whole squad's health added up (D312).

## HUD
- **Top:**
  - Tile tug-of-war bar, blue vs red, with counts.
  - The time left on this map, counting down to the limit (gold in its last minute, red and beating each second in its last 10 s, with a soft beep at 1:00 and on each of the last 5 s; D148/D150) and, in a siege, the siege tag.
  - Units alive for each side, under a helmet badge; a flag tile at each end of the tug-of-war bar. In the very first match "Troops" and "Land" labels hang under them for a few seconds, once ever (save `hudSeen`).
- **Bottom:**
  - Gold.
  - Current mini quest. Completing it pays bonus gold and the next one comes at once: three listed ones first (shuffled out of four), then mines, barracks and watchtowers in turn for the rest of the match, each counting from the moment it was handed out. Claiming tiles is only ever one of the listed three — a side that is behind could never finish it, and the panel would sit there for the rest of the match.
- **Always on screen:** the sound button (effects). On the menus and boards a music button sits beside it (music alone); in a solo match a pause button takes its place.
- **Pause** (solo matches: campaign, daily, quick match; Esc or P): the match stops and a board offers Resume, Restart (this stage again, counted as quit) and Menu. Esc, P, Enter or Space resume. The music keeps playing. Online and replays have no pause.
- **Keyboard on the boards** (`src/app/panelKeys.ts`): Esc goes back on every board but the menu (the results go to the menu). Enter or Space press the board's main button: Play on the menu, the newest open stage on the campaign map, Fight on the brief, Next stage (else Play again) on the results, Got it on How to play. ← / → turn the campaign's chapters and the leaderboard's tabs. A key presses the button, so it does what a tap does. A control reached with Tab keeps its own Enter / Space (and a slider its arrows) and shows an ink ring (never blue). A board opened by a key puts focus on its main button; one opened by a tap keeps no focus.

## Rival AI
- Plays by the same rule as a person: every 0.5–1 s it may flip one of its cards.
- It sees only its own face-up cards, like a person (never the hidden layout or rarities).
- Values each card: mines early (fewer once it has 6, fewer still past 9), barracks (the dearer the better; a common one is little use once its army is at the cap), towers by how many enemy troops are near home (a siege ram counts three, and from further off: a tower is what stops it before it reaches the buildings, D264), a mystery higher when gold piles up or the army is capped.
- Saves up when a better card is on the board and within 40 gold of its purse (a Barracks III: within 200, unless home is under attack), instead of spending on a much weaker one. When gold piles up past 150 with nothing better, it takes even a weak card.
- Plans where things go: mines toward the back, barracks and towers toward the front, more strongly after the first minute.
- **Last stand (D343):** with its castle down and 3 buildings or fewer left, it reads its threats off the field to what is left, takes any card it can afford (every card +40, no saving up) and puts it at the back, away from the enemy.
- **Skill** (a side's setup, `sim/setup.ts`): 0 beginner (slow, half at random, ignores chests), 1 novice, 2 skilled (slower than standard, noisier, and values chests at half), 3 standard (all of the above, quickest and least at random). Against the standard AI they win about 12 / 25 / 40 % (D331, D332); the quick match's Easy is the novice. **Style** leans its taste: 0 balanced, 1 builder (mines), 2 warlord (barracks), 3 turtle (towers), 4 gambler (mysteries); each wins about half against the balanced one.
- **Handicaps** (per side): starting gold, income %, castle hp %, a starting barracks (rarity), starting towers; and the siege time for both. Income is the smooth difficulty lever; a starting barracks is a strong one; castle hp barely matters.
- **Who the rival is** (`src/app/rival.ts`): one character per style, each with a name, a line and a portrait (the style's SVG icon on a red disc): Captain Bram (balanced), Goldie the Miner (builder), Warlord Krag (warlord), Old Stonewall (turtle), Lucky Jack (gambler). Names and lines are `rv_n<style>` / `rv_q<style>` in the lang tables.

## Campaign, quick match, daily — src/app/campaign.ts
- **Menu:** the HEXFRONT RUSH logo between a blue guard and a red ogre (the board's own atlas frames, not separate paintings; the ogre appears once its atlas page is in; D245) over the AI demo (the blue figure is the player's most mastered troop once one reaches mastery tier 2, D303) (the match HUD stays hidden behind the menu; a demo match that ends holds 2.5 s so its last blow reads before the next map), then Play (the next campaign stage) · Quick match + its difficulty (Easy / Normal / Hard / Brutal) · Achievements (a medal with n/12) · Codex (the player's banner) · Settings (a gear) · Daily · Online · How to play · Leaderboard (where the platform has one). Under it the player's record (their mastery title in gold, then wins · losses), hidden until the first match is played.
- **Campaign:** 6 chapters × 7 stages (the 7th a boss), each chapter one theme and one idea: first steps, gold rush (both start rich), blitz (early siege), fortresses (towers, strong castle), warlords (rival starts with barracks), the last front (all at once). Each stage is a fixed map (the seed), its rival's setup and maybe the player's. Stage 1-1 is the tutorial. The chapter screen shows its seven stages four to a row; on a phone held sideways, all seven in one row, so the Normal / Hard tabs and "Menu" fit.
- **Brief** before a stage: the rival's card (portrait, name, style, its line; a crown on a boss), what is different there (one line each), the three goals, the chapter's tip (how to play its idea) and the best winning time there, once won. On a short, wide screen it splits in two columns (the rival and the twists left; the goals, the tip and the buttons right). On a phone held upright its two buttons sit side by side and the lists are tighter, so a boss stage's five twists still leave "Fight!" on screen.
- **Boss stages** (the 7th of each chapter): "Stage 1-7 · Boss" in the brief, a "Boss · <name>" banner over the countdown and their own music (`boss`). A banner too long for the screen (a Russian boss name on a phone held upright) shrinks to fit its width.
- **Hard campaign** (Normal / Hard tabs over the chapter, shown once 1-1 is won): the same 42 maps against a stronger rival: one skill step up (to at most standard) and income x1.08, or x1.15 where the rival is already at standard (`hardStage`, DECISIONS.md D18, D226, D333). Hard stage n opens when Normal stage n and Hard stage n-1 are won. Its own stars and best times (Save.hard, Save.hardBest); the star leaderboard counts both; its grid is dark wood.
- **In the match:** the HUD's bottom-right line counts the chests and camps taken toward the second star (green once there) and gives the par.
- **Results** (a cream board like the other panels): the reason and the title, the tiles held by each side (counting up), the time played and the stage's best winning time ("New best time!" when beaten), the stars (new ones flash; the chests star says how many were taken of how many needed, "Chests 2/4", the same count as the HUD line), a table of both sides' match (the most gold mines and the most barracks standing at once, a stage's free ones included — every rebuild used to count, so a long match read "Barracks 74 vs 77"; chests and camps taken; the largest army on the field at once; the better number in its side's colour; D241), Next stage after a win, after a loss what lost it, said from that match's numbers (the biggest gap the rival won: rarer barracks, mines, barracks, chests and camps, or else the largest army, the buildings a stage hands out left out of the gap; `src/app/lossReason.ts`) and a general tip only where no gap stands out, "Campaign complete! ★ n/126" after winning 6-7, the achievements just earned, what the stars just unlocked ("Unlocked: Desert board"), then what mastery unlocked (a paint, a title) and the entries that reached tier 2 or 3 ("Militia: mastery 3"; three lines at most, then "+n more"; reaching tier 1 gets no line, D309). On a short, wide screen (a phone held sideways) the board splits in two columns: the score on the left, the stats and the buttons on the right.
- **Achievements** (`src/app/achievements.ts`, twelve, kept in the save, earned at the end of a match against the AI): First Victory; Treasure Hunter (win having taken every chest and camp); Legend (a legendary barracks); Blitz (win within 2:30); Full Chapter (every star of a chapter); Daily Habit (the daily won 3 days in a row); Brutal (a quick match on Brutal); Horde (50 troops on the field at once); Conqueror (all 42 stages); Hard Chapter (all 7 stages of a chapter won on Hard); Field Medic (healers heal 5000 in one match); Wrecking Crew (siege rams knock down 5 buildings in one match; D304). The menu's medal opens them all, lit when earned, each with how to earn it. On a phone held sideways they stand five to a row under a one-line title; on a phone held upright the medals scroll and "Back" stays in view.
- **Codex** (`src/app/codex.ts`, `codexPanel.ts`, `meta.ts`; D242): the menu's banner button opens it, four tabs. *Troops*: one entry per unit in `UNIT_KEYS` plus the castle guard, so a unit added to the rules gets its page by itself. *Buildings*: castle, gold mine, watchtower, barracks, mystery. *Map events*: chest, hoard, camp, warband. An entry is a black silhouette with "???" until the player has had one in a counted match (solo or online, finished to the results); then its atlas figure, name, rarity (troops), a one-line role, its numbers read from `rules.ts` (health, damage, attack interval, reach in tiles, speed, training time, and where a troop has them its splash radius, its heal and casts, its damage multiplier on buildings (D271); cost, income, the watchtower's splash) and how many: fielded (every troop of the player's that took the field: barracks, mysteries, camps), matches (castle and guard), built, taken. A match left halfway, a replay and the menu demo count nothing.
- **Mastery** (`src/app/mastery.ts`; D301, D308, D341): every codex entry has three tiers, read from its count: tier 1 is the first one had, tier 2 about four matches' worth of the AI's own output, tier 3 about forty (militia 680 / 6800, siege ram 54 / 540, mystery 32 / 320, chest 7 / 70), so the gold rims come somewhere between the 30th and the 50th match. A tier-1 card shows two of its numbers, tier 2 all of them, tier 3 adds a gold rim; three diamonds and "/ next" sit by the count. A card not yet seen is still "???", with no count and no threshold. The codex's title counts tiers (n/60).
- **Mastery rewards** (`src/app/masteryRewards.ts`; D302): the tiers added up unlock, in turn, titles and banner paints: Recruit 8, paint 1 at 16, Sergeant 20, paint 2 at 26, Captain 30, paint 3 at 35, Commander 40, paint 4 at 45, Warlord 50, paint 5 at 55, Grand Marshal 60. A title shows in gold on the menu's record line, a paint recolours the banner the stars gave. The Rewards tab has a bar to the next one and the titles and paints to pick (a locked one shows "???" and the tiers it needs). Saved as `title` and `paint` (`metaV` 2, D305).
- **Star rewards** (`src/app/unlocks.ts`; D243): the campaign's stars (Normal and Hard together, 252 at most) unlock, in order: Meadow board (0), Desert board (5), banner 2 (10), Snow board (18), banners 3–8 (27, 40, 60, 85, 105, 126). The quick match's tray has a row of boards over the difficulty (any, meadow, desert, snow; a locked one shows its stars); a board picked gives a quick match on that theme (the seed is redrawn until the map's theme matches; the map is otherwise as random as before). A banner (a pennant in its colours with a toy from the board as its emblem) is the player's mark on the menu's codex button and the codex's head. The codex's Rewards tab shows a bar to the next unlock ("3 more ★ for Snow"), the banners and boards to pick. Kept in the save (`codex`, `starsSeen`, `boardTheme`, `banner`, `metaV`; a save from before them gets the castle and guard counted once per match played and every unlock so far taken as already seen).
- **Stars:** win; win having taken at least half the map's chests and camps; win within the par time. A stage keeps every star ever earned. The next stage opens when this one is won.
- **Loss-streak relief** (`reliefSteps`, campaignUi.ts): a normal campaign stage lost twice in a row gives its rival 8 % less income, one step more for each further loss there, three steps at most (76 % of its income). A win there ends it, and so does a loss on another stage (that one starts its own count). The brief says so first ("Your rival is a little weaker this time") and its income line gives the eased number; the match opens with the same line. The Hard campaign, the daily and the quick match never ease.
- **Luck** (`LuckModel`, luckModel.ts; the sim's `SideSetup.luck`, layoutTilt.ts and fortune.ts; D169): a quiet second hand, never shown or told. Every solo match the player starts gets a tier read off the save: a slump (one more per solo loss, at most 4; a win takes two off, two wins in a row clear it; a match left from the pause menu, Menu or Restart, after 30 s counts as a loss; a match played without luck, the daily and the tutorial, does not move it) gives tier slump − 1, a loss (the last building falling) in the first 60 % of the time limit one more for the next match, a new player (fewer than 3 matches) and one back after 3 days away at least 1; Hard is capped at 1; the daily, the tutorial, online play and the AI never get any (−1, the printed odds draw for draw). Tier 0 is the safety nets only, 1–3 the tilt:
  - *Layout*, the player's own half only, on its own random stream (the rival's cards and the mine count do not change): barracks odds a rarity up at the tilted tables' rate and filler Barracks I cards turned into towers near home and into Barracks II in the middle zone (both growing per tier); from tier 2 a rare opening barracks, an epic one within 4 tiles of the castle and the player's own map events a tile nearer; at tier 3 the farthest gold mine a tile nearer too (the gap kept; a mine is the strongest card there is, so only one).
  - *Mystery*: the empty weight 4 lower per tier (never below 25 of 100); being behind on ground lowers it more, fading out with the other comeback outlets; two empties in a row halve it, three make it 0; from tier 2 the match's first mystery is never empty; and once a match, with the castle under half its hp and an enemy troop within 2 tiles of it (with the castle gone: within 2 tiles of any building left, D343), a mystery gives an epic or legendary squad.
  - *Rubble*: a tile that comes free again draws its filler card and a rubble barracks its rarity from the same tilted tables.
  - Never touched: which unit a rarity trains, quests, the AI, income. A mystery is still one draw from the same stream whatever its weights, so replays and snapshots stay in step.
- **Daily challenge:** the same for everyone that day (seed from the date), a twist by day of the week, the rival's style by date; its own three stars and a win streak.
- **Calibration:** `npm run campaign` plays each stage with the standard AI standing in for the player (`HARD=1` for the hard campaign); `npm run campaigntune -- <chapter>` sets the rivals' incomes for a falling win-rate curve (DECISIONS.md).
- **Settings** (the menu's gear, `src/app/settings.ts`, kept in the save): sound effects and music (a switch and a volume slider each, 0–100 % in steps of 5, heard while dragged; the gain is the square of the slider so its middle sounds about half as loud; the slider greys out while its switch is off), vibration (only where the browser can vibrate), graphics (Auto: the frame governor starts on the device's level and steps down when frames drop; High: the top level, never stepped down; Battery saver: the saver level, 30 fps), reduce motion (follows the system setting until switched; no shake, bounce or slide, fades stay), language (Auto follows the browser), and the replay sharing switch with its privacy link (where replays are collected). On a short screen the graphics label sits beside its tabs.
- **Vibration** (`src/app/haptics.ts`, `navigator.vibrate`: Android browsers, not iOS): in matches the player plays (solo, online), never in replays or the menu demo: a legendary barracks of theirs (a triple pulse), one of their buildings lost, their castle hit (a tick, at most every 0.8 s; their castle falling buzzes like any building lost, D343), the end (a win pattern or one long buzz). Off while paused. Turning the switch on buzzes once.

## Onboarding
Until the tutorial is done, Play starts it (stage 1-1) straight away, with no rules card first: it teaches by contextual hints. The "How to play" card stays in the menu for later; on a short screen its five rules scroll (in two columns on a phone held sideways) and "Got it" stays in view. It always plays on the same map (seed 2, a meadow), so the cards it points at are always the same:
1. Gold mine: "Tap the gold mine card" (a mine adds income for the whole match).
2. Barracks.
3. Map events: the nearest chest or camp is marked; "Chests and camps go to whoever first flips a card on them or next to them".
4. Win condition: "Raze every rival building to win! Rams smash buildings, healers mend, towers hit groups." (D307, D343; in every language no longer than step 3's text, so the pill keeps its size). "How to play"'s castle-and-troops rule ends with the same three.

Each step moves on when the player has done what it asks, and stays up at least 3 s so it can be read (`MIN_READ`). A step the player does not take up gives way after 25 / 25 / 20 / 12 s (`STEP_GIVE_UP`): the first two only once the player has flipped some card since the step opened (they are playing, just not as told), the last two regardless.

**First-time hints** (`src/app/hints.ts`), after the tutorial, on the same hint pill, each said once ever (Save.hints), one at a time for 6 s with 3 s between, only in solo matches (stage 1-1 says only the tutorial's own lessons: no time-limit or mystery hint there; a match against an eased rival opens with the relief line first): the gold mine (one on offer with none standing), the map's time limit (15 s in, and only in the first half: how long the map lasts, that more tiles wins at the bell and a tie counts as a win), the mystery card (the first one offered: 35 gold, it may hold nothing, a squad or even a barracks; an empty one takes only its own tile, a squad or a barracks the tiles around it too, D271), the siege (20 s before it: when it starts; troops then hit buildings harder and more are allowed), the troop cap (the first time the army reaches it: barracks wait for room; the siege raises the cap). They explain rules, never what a face-down card holds. A hint too long for one line wraps onto two or three (Chinese and Japanese break between characters); the quest's text in the bottom panel shrinks to its box.

A pointing hand taps where the current step wants the player, and only ever a card the player can flip right now:
the nearest affordable card to the castle (build), then an affordable barracks card (barracks), then -- in the events
step -- the affordable card nearest the nearest map event, the first stone of the road there. The event itself is not
tappable (it sits out in the open until a card under it is flipped), so it is marked with a slow gold ring instead of
the hand. When the player cannot pay for any card the hand simply goes away; the hint stays (D142).

## Online 1v1 (lockstep)
- **Menu → Online 1v1:** "Create room" shows a 4-letter code. The rival types it and presses "Join". The creator plays blue, the joiner plays red.
- **Same simulation on both sides:** each player's commands go through the relay, which stamps them onto frames. Both clients run the identical deterministic sim. Details are in ENGINE.md.
- **Taps feel instant:** a tapped card flips at once on screen; the building appears when the relay has stamped the command, a frame or two later.
- **Status line** (above the bottom bar, right):
  - ping;
  - "Reconnecting…" while the link is down (it retries on its own);
  - "Rival disconnected";
  - "Out of sync" if a checkpoint hash ever differs.
- **Reload or a dropped link resumes the match:** the client rebuilds it from the seed and the relay's frame log.
- **Leaving:** a seat that stays offline for 30 s forfeits. The flag button forfeits too; press it twice within 2.5 s.
- **Relay required:** the button only appears when a relay is reachable, which means the dev server (its pages use the relay on port 8787), the build served by `server/relay.ts` on localhost or a LAN, or a `?server=wss://host` parameter. The Playgama build has no hosted relay yet, so it is single-player only there.

## Platform — src/platform/
The game talks to its host through one `Platform` interface. `WebPlatform` is the plain page; `PlaygamaPlatform` (the Playgama build, after Potion Siege) adds Bridge. Nothing in the game can break because of the SDK.
- **Init:** `PlaygamaPlatform.create()` waits at most 5 s for Bridge and reads the save through it before the game boots. Without Bridge (local preview, adblocker) everything falls back to the web platform. Bridge's `mock` and `qa_tool` platforms count as web, so a preview never counts as a Playgama player.
- **Language:** with Bridge up, the platform's language alone (Playgama rule 3.4.2: never the browser's), English when it names none or one the game lacks. Without Bridge (the web page) the browser's. `?lang=xx` still wins on a test platform (QA tool), to check a translation.
- **Languages (13):** English, Chinese, Russian, Spanish, Portuguese (Brazil), German, French, Turkish, Japanese, Korean, Italian, Polish, Indonesian: one table each in `src/app/lang/`; English fills any key a table lacks. Lilita One has no CJK, no Hangul, no Cyrillic, no ş ğ İ and no ą ć ę ł ń ś ź ż, so zh, ja, ko, ru, tr and pl draw in the system font at a heavy weight (`SYSTEM_FONT` in `i18n.ts`).
- **Storage:** one batched read at boot, then writes are batched to the next tick and flushed on hide, pagehide and the host's pause. It falls back to localStorage when Bridge is absent.
- **Lifecycle:** `game_ready` goes out with the first frame the loading screen is not over, the menu or the board of a first open's tutorial; a visible page that draws no frame for 1.5 s after the start sends it by the clock instead (`ReadySignal`, D347). Gameplay start/stop brackets are deduplicated, and a start never goes out before `game_ready`. Level started / completed / failed follow the match.
- **Interstitial `match_end`:** asked for at the results' breaks (Again, Menu, Next stage, Watch replay), except after the tutorial and stages 1-1 and 1-2 (`interstitialFits` in `src/app/ads.ts`; the hard campaign's first stages count as later content). How often one plays is Bridge's call alone (`minimumDelayBetweenInterstitial`, 60 s): Playgama's Required steps 7 forbid a cooldown of the game's own, so there is none, and a call that comes too early just fails and the game goes on.
  - Watchdogs: 15 s for the ad to open, 300 s for it to close.
  - A given-up ad can't stack with the next one.
  - The game pauses and mutes while the ad is on screen, and also follows the host's pause and sound switches.
  - The panel under an ad stays live while the host fetches it, so a tap in that gap is remembered rather than dropped: the last button tapped is the one that acts when the ad is gone, and it never starts a second ad (`src/app/ads.ts`).
- **Rewarded ad `head_start`** (`src/app/headStart.ts`): an offer on the brief of a campaign stage or the daily challenge, and on the results after losing one solo ("watch an ad: +60 gold retry", which starts the retry at once, with no interstitial on top), only where Bridge says rewarded ads play. The button gives the gold's worth in seconds of the player's castle income on that map (18 s at the standard income, 12 s on a daily with 150% income). The player alone asks for it; the button says it is an ad. Watched through (the `rewarded` state, never a bare close), the next attempt of that stage starts with +60 gold, once; the offer then comes back. A skipped or failed ad gives nothing. Stages are balanced without it. The gold goes into the match config, so its replay plays the same. What was earned belongs to that one match and nothing else touches it: reading another stage's brief, going back to the map, even playing something else first all leave it waiting. Tapping Fight! while the ad is still loading starts the match as soon as it ends, with the gold it earned.
- **Meta game's rewarded ads** (`src/app/meta/core/economy/ads.ts`, `Ads.offer` / `Ads.watch`): `flip_all` and `idle_rush` three times a day each, `free_pull` once. The use is counted when the ad was watched to its end. None is offered while `META_LEVEL` is 0.
- **Payments** (`src/platform/payments.ts`, `src/app/meta/core/till.ts`): paid, given and saved, then consumed; what was cut short is given at the next start. Nothing is sold while the host has not said which save is the player's (`Platform.saveSettled`). No host has it yet.
- **Leaderboard `campaign_stars`** (numeric, highest first, set in the console): the player's campaign star total, Normal and Hard together (0–252), is set after every stage result that changes it. The menu's Leaderboard button opens a panel with the top rows (rank, the platform's name, stars) and shows only where Bridge runs leaderboards in the game (`leaderboards.type === 'in_game'`). `playgama-bridge-config.json` names it under `leaderboards` and turns Playgama's SaaS boards on for `playgama` and `qa_tool` (public token = the app id). `?lb=fake` fakes a board on localhost.
- **Leaderboard `daily_wins`** (numeric, highest first): the total of daily challenges the player has won (Save.dailyWins), set after each daily win (and both boards again at boot). The board panel has two tabs, Stars and Daily.
- **The Playgama build** (`vite.playgama.config.js`): relative base, entry `src/main.playgama.ts`, the Bridge SDK tag from Playgama's CDN ahead of the entry, and `playgama-bridge-config.json` emitted next to `index.html`. The build fails if the page was never rewritten. `scripts/pack_playgama.py` zips it with `/` paths and no directory entries.
- No other external requests.

## Audio — src/app/audio.ts
Ported from Holy Kicker.
- Closed cue table: priority, gain, minimum gap, pitch variance.
- Per-frame gate: repeats of a cue merge into one louder voice.
- 14-voice cap with priority stealing; compressor on the effects bus.
- Music: two `<audio>` decks with 2 s equal-power crossfades, used both for track changes (lobby, battle, boss) and for the loop. Three tracks, mono 64 kbps MP3 (about 1.6 MB together; the two old ones were 4.4 MB): lobby, battle, boss (boss stages).
- Two switches: the sound button silences the effects, the music button the music; the host's sound switch and a pause (hidden tab, an ad, the host's pause) silence both. The player's pause menu keeps the music on.
- **Mix:** the win and lose stings at gain 0.22 (they were about 11 dB over the game), the legendary sting at 0.35 (about a build's level), melee at 0.5 (about a shot's level; it was about 7 dB under the arrows).
- **Wood sounds** to match the toy look: wood knocks for taps, hits, melee (`melee`, its own cue), building (a plank), spawn (a wooden step), a book placed for the card pop and a heavy wood crack for a building lost; the win, lose and legendary jingles are Kenney's pizzicato versions of the old 8-bit melodies.
- Sources: all CC0 (Kenney, OpenGameArt), see THIRD-PARTY-NOTICES.txt. Rebuild `public/sfx` and `public/music` with `python scripts/import_audio.py`.

## Feel
- Font: Lilita One (OFL), Latin only. Chinese, Japanese, Korean, Russian, Turkish and Polish use the system font.
- **UI skin:** wooden-toy panels and buttons (cream wood with a dark rim, green for the main action, gold for the selected difficulty; never blue, which belongs to the teams), the same logo on the loading screen, SVG icons only (no emoji). Switches are wooden sliders that turn leaf green when on.
- Hit flash is a white overlay.
- Trauma screen shake on building loss.
- Damage numbers on guards, troops and buildings; hits within 0.4 s merge and re-pop.
- Coins fly from mines, map events and quests into the gold pill, which pops as they land and shakes red when the player can't afford something; a "Not enough gold" slip hangs from the pill (D163).
- Reduce motion (settings, or the system preference) drops shake, bounce and slide; fades and colour changes stay.
- Results reveal one item after another, and the score counts up.

## Dev switches (localhost only)
- `?autoplay`: blue plays itself, no tutorial.
- `?speed=N`: simulation runs N× (max 16).
- `?seed=N`: fixed match seed.
- `?lang=zh`: play in that language (any host; checks a translation): en zh ru es pt de fr tr ja ko it pl id.
- `?upload`: send solo replays to the dev relay (the dev server sends none otherwise).
- `?meta=N`: the meta game up to phase N (`META_LEVEL` otherwise), with `window.HexfrontMeta` in the console: `give`, `set`, `days`, `hours`, `unit`, `build`, `commander`, `power`, `save`, `clear`.
- `?pay=fake`: a shop that sells everything for nothing (web build only).
- `?kit=1`: every component of the meta screens on one page (dev server only).
- A replay file (`.json` from `Hexfront.replay()`, or a relay `.json.gz`) dropped on the page plays it.

## Commands
Run all of these from this folder.
- **Play:** `npm run dev`, then http://localhost:5207.
- **Online locally:** also `npm run relay` (port 8787), then open http://localhost:5207 in two tabs.
- **All checks:** `npm run check` (typecheck, vitest, file length). Tests cover determinism, golden hashes, replay, loopback netcode and the determinism lint.
- **Balance:** `npm run balance` plays 120 seeded AI-vs-AI matches (`N=300 npm run balance` for more; `npm run balance -- 5 12 99` prints a line per seed) and reports match length, sides, comebacks, flips, rarities, how much of the card layout each side found, and how often each kind of luck won.
- **Replays:** `npm run replays` plays the relay's kept matches again and reports how they went.
- **Campaign:** `npm run campaign -- [maps] [chapter] [stage]`, `npm run campaigntune -- <chapter> [maps]` (above).
- **Package:** `npm run build:playgama` writes `../dist/hexfront-playgama.zip`.
