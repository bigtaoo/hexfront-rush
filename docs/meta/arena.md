# arena：竞技场（第 2 期）

写给集成会话，以及要接着这里写的 `calib`、`pass`、`pay`、`tasks`、`elite`。

`META_LEVEL` 低于 2 时，玩家看到的和以前一样：没有入口、没有红点，不写存档。

## 1. 做了什么

- 16 个段位（青铜 III 到王者），加减分、连胜加分、晋级赛。大段不掉，小段可掉。
- 一轮：竞技场面板 → 匹配页 → VS 页 → 一局 → 结算条（加减分、连胜、升段）→ Play again 换下一个对手。
- 段位之路（15 份奖励）、排行榜、赛季结算弹窗。
- 每个大段一张场地，只换颜色。
- 中途离开、关页面、刷新都按输算，同一局只扣一次。
- 对局、录像和统计认得三种新模式：`arena`、`exped`、`elite`。
- 13 种语言。

| 文件 | 内容 |
|---|---|
| `core/economy/arena.ts` | 全部数字，调数值只改这里 |
| `arena/arena.ts` | `ArenaSystem`：开局、结算、离开、段位之路、赛季、红点 |
| `arena/Ladder.ts` | 一局之后分数和段位怎么变 |
| `arena/RivalMaker.ts`、`RivalNames.ts`、`nameList.ts` | 对手是谁、叫什么 |
| `arena/RatingBoard.ts` | 提交和读取排行榜 |
| `arena/ArenaPage.ts`、`MatchPanel.ts`、`VersusPanel.ts`、`RoadPage.ts`、`BoardPage.ts`、`SeasonPanel.ts` | 六个面板：`arena`、`arena.match`、`arena.vs`、`arena.road`、`arena.board`、`arena.season` |
| `arena/ClimbShow.ts`、`ClimbStrip.ts` | 结算页上的那一条 |
| `src/view/arenaGround.ts` | 六张场地，以及种子和场地的换算 |
| `src/app/matchLaunch.ts` | `enterArena`：选种子、开局、Play again |
| `src/app/recorder.ts` 的 `matchLabel`、`funnel.ts` 的 `matchDims` | 录像名和统计里的 `arena`、`exped 3`、`elite 7`（从 1 编号） |

数字（按 `econ.md` 4.7）：

| 大段 | 青铜 | 白银 | 黄金 | 铂金 | 钻石 | 王者 |
|---|---|---|---|---|---|---|
| 赢 | 15 | 15 | 15 | 15 | 15 | 15 |
| 输 | 6 | 6 | 10 | 10 | 15 | 15 |
| 每小段的分数 | 60 | 80 | 100 | 120 | 140 | 不封顶 |

三连胜起每胜多 5 分，五连胜起多 10 分。晋级赛输了留满格的 80%。

## 2. 给别的系统

- **`home`：** 入口已经接好，我从冒险页的卡片点进去打过一局。红点 `hub.dots('arena')` 是没领的段位之路份数，加上没领的赛季奖励。赛季弹窗由 `greets` 自己弹。
- **`calib`：** 对手战力和显示的段位都读 `tierTable.ts`，表改了这里自己跟上。风格随种子随机，不看段位。
- **`pass`：** 换季时发总线 `season {season, peak}`，`peak` 是上季最高小段位。段位基金可以继续读 `arena.best`。段位名现在有两份（`pass.tier.*` 和我的），以后可以合成一份。
- **`pay`：** 你们的接口够用。提交的分数和 `pay.md` 写的不同，是 `赛季号 × 100000 + 分数`，理由见 D430。后台的榜照原来的设置建（记最高分，从高到低）。
- **`tasks`：** 每局结算发 `arena {won, rank, points, streak}`，中途离开也发，`won` 为假。本季首次到达一个小段时发 `promoted {rank, big}`。
- **`elite`：** `matchLabel` 和 `matchDims` 已经认得 `elite`，不用再改。
- **`econ`：** 模拟器里晋级赛不算连胜，游戏里算：晋级赛赢了连胜加一，输了断掉。差别很小，要不要对齐由你们定。
- **遥测：** `arena_end`，字段和总线 `arena` 相同。钱包来源是 `arena_road` 和 `season`。

## 3. 契约够不够用

够用，没有要加的。只差第 5 节的三行接线，都在 `game.ts` 里。

## 4. D 条目草稿

### D420 竞技场的加减分（2026-12-22）

赢一律 15 分；输在青铜、白银扣 6，黄金、铂金扣 10，钻石以上扣 15。低段位胜率不到一半也能往上走，高段位要真的赢得多。大段不掉，小段可掉。

### D421 晋级赛（2026-12-22）

每个大段的最后一小段满格后，下一局是晋级赛，对手来自下一个大段。赢了升段，分数从 0 开始；输了留 80%，攒满再打。晋级赛不加分，但算进连胜。

### D422 对手由存档决定，不能挑（2026-12-22）

下一个对手由存档的随机数和已打的局数算出。关掉面板、刷新页面，遇到的还是同一个人，打完一局才换。否则玩家会反复刷新，直到碰上弱的。

### D423 对手的风格不看段位（2026-12-22）

`calib` 量出同战力时龟缩型强、赌徒型弱。如果某个段位固定一种风格，那一段就会特别难或特别容易，所以风格随种子随机。

### D424 对手的名字（2026-12-22）

名字来自手写的名单，少数是「没起名」的默认名；平台允许读榜时，再混入榜上的名字。只取名字，不取分数和名次，不写进存档。存档记最近 12 个名字的编号，这些名字尽量不再出现。

### D425 开了局就算一局（2026-12-22）

开局时在存档里记一笔，结算或离开时在同一次写盘里清掉并计数。页面中途关掉，下次启动看到这一笔就按输算。所以刷新躲不掉扣分，也不会扣两次。游戏自己出错中断的局不算。

### D426 场地写在种子里（2026-12-22）

竞技场的种子都不小于 2³¹，除以 6 的余数就是场地。录像只有种子，没有玩家的段位，这样回放也能画出同一张场地。别的模式的种子都小于 2³¹，不受影响。场地只换颜色，地图和规则不变。

**没选的。** 在录像里加一个字段：旧录像没有它，格式也要升版本。

### D427 段位之路只记一个数（2026-12-22）

存档只记领到第几份，领后面的会把前面的一起领走。奖励按历史最高段位算，换季降段不影响，每份一生只能领一次。

### D428 赛季从战令那一期开始（2026-12-22）

赛季是 UTC 自然月，第 3 期才生效。在那之前爬的段位算进第一个赛季。换季降一个大段、分数清零，按上季最高段位发奖。离开几个月也只结算一次；上季奖励没领的，下次换季时自动发到账。从没打过竞技场的玩家不结算，也不弹窗。

### D429 Play again 换新对手（2026-12-22）

竞技场结算后点 Play again，会重新匹配，不和同一个人重打。

### D430 榜上的分数带赛季号（2026-12-22）

一律提交 `赛季号 × 100000 + 分数`。能按月读的平台，当月排名不变；只有永久榜的平台，新赛季的分数总比旧赛季高，读的时候只留本季。平台只有在回答时才说明支不支持按月，两种写法混在一张榜上分不开，所以只用一种。

读不了榜的平台，整个榜不显示。

## 5. 要集成会话改的

**`src/app/game.ts`，三处：**

1. `leaveSolo()` 的末尾加 `this.hub.registry.get('arena').leave();`。现在从暂停菜单退出时，要等重新打开竞技场、开下一局或刷新才记输。不会漏扣，但玩家当时看不到。
2. `FaultGuard` 的回调改成 `() => (this.hub.registry.get('arena').void(), this.tele.quit('fault'), this.toMenu())`。`void()` 要在 `toMenu()` 之前，否则游戏自己出错也会算玩家输。
3. `hub` 造好以后加 `this.hub.registry.get('arena').board = new RatingBoard(this.platform, this.hub);`。不接的话排行榜不出现，其余照常。

可选：竞技场的暂停菜单藏起 Restart。现在点它会算输掉这一局，再直接开下一局。判断是不是竞技场对局用 `this.mode === 'solo' && this.match.kind === 'arena'`；只看 `match` 不够，看录像时 `mode` 是 `'watch'`。

**`DECISIONS.md`：** 第 4 节的 D420–D430。D431–D434 没用。

**`STATUS.md`，Documents 表加一行：**

```
| [docs/meta/arena.md](docs/meta/arena.md) | The arena: points, promotion matches, rivals, the tier road, seasons, the leaderboard, the six grounds. | current |
```

**`GAMEPLAY.md`，加一节：**

```
## Arena — src/app/meta/arena/

Opens after stage 7 (`META_LEVEL` 2). All numbers are in `core/economy/arena.ts`.

- **Tiers** (D420): bronze, silver, gold, platinum and diamond with three small tiers each, then the king. A win gives 15 points, a loss takes 6 / 6 / 10 / 10 / 15 / 15 by big tier. From three wins in a row a win gives 5 more, from five 10 more. A big tier is never lost; a small one can be.
- **Promotion match** (D421): once the last small tier of a big one is full, the next match is against a rival of the next big tier. A win moves up, a loss keeps 80% of the points.
- **Rivals** (D422–D424): worked out from the save and the number of matches played, so reloading brings the same one. Their style is random and does not depend on the tier.
- **A match begun counts** (D425): leaving it, closing the page or reloading is a loss, counted once.
- **Grounds** (D426): one per big tier, colours only. Arena seeds are 2^31 and up, and `(seed - 2^31) % 6` is the ground, so a replay shows it too.
- **Tier road** (D427): each small tier reached for the first time ever pays once.
- **Season** (D428): a UTC month, on from `META_LEVEL` 3. At its end the player steps back a big tier and is paid by the season's highest tier.
- **Leaderboard** (D430): `arena_rating` holds season × 100000 + rating. It is hidden where the platform cannot be read.
```

## 6. 验证过的

检查（32cc637，在 `meta` 的 `1ba5388` 上，含 shop、不含 exped）：

- typecheck、check:filelength、check:classes 通过。
- 全套测试 238 个文件、2445 条，2444 条通过，1 条失败：`home/HomeScreen.test.ts` 的 “is left out while there is no such panel yet”。它拿 `shop.offer` 当还没有的面板，shop 合并后这个面板有了。在不含竞技场的 `1ba5388` 上单跑同样失败，与竞技场无关；后来的 `meta` 已改用 `no.such`。

在浏览器里（`?meta=2`，自动对战）：

| 试了什么 | 结果 |
|---|---|
| 青铜 III 赢、输 | 0 → 15 → 9 |
| 白银 III 输 | 70 → 64 |
| 连胜第五局赢 | +25（15 加连胜 10），白银 III 60 分升到白银 II |
| 晋级赛赢 | 白银 I → 黄金 III，0/100 |
| 晋级赛输 | 100 → 80，连胜清零 |
| 从主界面的竞技场卡片进去赢一局 | 白银 II 0 → 15 |
| 对局中刷新 | 只多一败 |
| 中途离开再回来 | 补记一败，不重复扣 |
| 换季（`?meta=3`） | 黄金 II 降到白银 II，弹窗显示上季奖励，领取后数额对，不再弹 |
| 段位之路全部领取 | 数额对，再点不给第二次 |
| 录像回放 | 场地和对局时一样，不改存档 |
| 空存档、老存档、`META_LEVEL` 0 | 正常；最后一种什么都看不到 |

每次都对过存档里的段位、分数和胜负数。

布局：六个面板和三种结算条，13 种语言，360×640 和 640×360，共 260 屏，没有溢出或重叠。中文和德文截图看过。之后改了三句中文和两个对手名字，没有重量。

## 7. 没做、没验证的

- 真平台上的排行榜没试过，只用了本地假榜。假榜的分数不带赛季号，所以「You」总在最前，这只影响开发。
- 第 5 节的三处接线没有合着试过。从暂停菜单退出、游戏出错中断，只有测试覆盖。
- 刷新后「你中途离开了一局」那句提示没有亲眼看到。
- 没在真手机上试过。中文和德文以外的文案没有母语者看过。
- 胜率没有量过。对手强弱取决于 `tierTable.ts`，由 `calib` 定。
