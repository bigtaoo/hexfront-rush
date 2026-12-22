# elite：精英战役（第 4 期，0.11.0）

写给集成会话，以及以后要给精英关加东西的会话。

`gate.open('elite')` 为假时（`META_LEVEL` 低于 4，或第 14 关还没过），玩家看到的和以前一样：没有第三个页签，没有横幅卡，文案和部件的代码块也不下载。

## 1. 做了什么

- **第三档难度**：同样 42 关、同样的地图、同样的关卡条件。每关先在困难档打赢，精英档才开；整档由 `gate` 控制（过了第 2 章）。
- **对手带养成**：对手的配装是 `RivalLoadout.forPower(…)`，战力是逐关量出来的（第 5 节）。对手的水平统一是老兵，困难档的收入加成、普通档的削弱城堡都不用：前两档靠它们调难度，这一档靠配装调。首领关的强化城堡、开局兵营、塔、初始金币都保留。
- **推荐战力**：1250 到 2050，42 关匀着涨。意思是「战力正好等于它的玩家，胜率一半」。
- **奖励**：三个目标各发一次，记在 `paid.elite`；打赢过的关每天可以重打一次，给该关兵种的突破卡 1 张和碎片 2 个，42 关合计每天一次。
- **指向养成**：战力不够时，简报和失败结算都写明推荐战力、玩家战力，下面是「去升级兵种」按钮，直接到兵种页。
- **战役面板**：第三个页签「精英」，每关显示推荐战力和给哪个兵的突破卡；够得着的关数字变淡，下一关高亮。

**没有做单独的全屏 `elite` 面板。** 精英关的地图、章节、星星和简报，与普通、困难完全同构；另做一个面板等于把这两屏再画一遍，玩家还要多记一个地方。冒险页的横幅卡直接打开战役面板的精英页签。

| 文件 | 内容 |
|---|---|
| `src/app/campaign.ts` | `ELITE`（42 行：对手配装战力、限时）、`eliteStage`、`eliteOpen` |
| `src/app/campaignUi.ts` | 第三个页签、精英关的简报、目标和最好成绩 |
| `src/app/meta/elite/elite.ts` | 系统入口：`rival(id)`、`next()`、`chapter()`、红点、收 `match` 事件后发奖 |
| `ElitePay.ts` | 该付什么、付过没有、今天重打过没有 |
| `eliteRival.ts` | 推荐战力和对手这一侧 |
| `EliteScreens.ts`、`EliteParts.ts`、`elite.css`、`lang/` | 画在地图、简报、结算上的部件；部件和文案是单独的代码块，开了才下载 |
| `core/economy/elite.ts` | 数值表 |
| `scripts/lab/elite/` | 量战力的工具和浏览器走查脚本 |

## 2. 要集成会话改的共享文件

补丁在共享笔记目录：`elite-shared.patch`（按最新 `meta` 生成，`git apply` 直接能用）。没有它，编译和测试照样全绿，但玩家进不去精英关。

| 文件 | 改什么 | 为什么 |
|---|---|---|
| `index.html` | `modeHard` 后面加一个隐藏的 `modeElite` 页签 | 战役面板的第三个页签 |
| `src/app/screens.ts` | `elite` 取值器；`campaign()`、`brief()` 把它传下去；精英页签下选关得到 `{kind:'elite', id}` | 地图和简报要知道现在是哪一档 |
| `src/app/pageWiring.ts` | 三个页签一起接线；出战时精英关走 `launch.meta(m, rival)`；返回和下一关认识精英关 | 对局入口 |
| `src/app/result.ts` | 最好成绩用 `timesOf`；失败后加「推荐战力」一行 | 战力不够时指向养成 |
| `src/app/rival.ts` | `isBoss` 认精英关 | 首领横幅和音乐 |
| `src/app/campaign.elite.test.ts` | 补一条 `isBoss` 的断言 | 它依赖上一行，所以跟着补丁走 |
| `src/app/meta/home/HomeDoor.ts` | `elite()`；`map()`、`play()` 先关掉精英页签 | 从主按钮进来的仍是普通战役 |
| `src/app/meta/home/AdventurePage.ts` | 战役卡后面加精英横幅卡 | 入口，见第 3 节 |

另外两处文字：

- `docs/meta/core.md` §6 的来源表加两个：`elite`（首通和目标奖励）、`elite_daily`（每日重打）。
- `matchLabel`、`matchDims` 的 `elite` 由 `arena` 补，我没有动。

## 3. 入口清单

| 放哪儿 | 条件 | 图标 | 红点 | 点了去哪 |
|---|---|---|---|---|
| 冒险页，战役卡后面 | `gate.open('elite')` | `bn_elite` | `hub.dots('elite') > 0` | 战役面板的精英页签，停在下一关那一章 |
| 战役面板第三个页签 | 同上 | 无 | 无 | 同上 |

红点亮的条件：今天的重打还没用，并且至少赢过一关；或者下一关已经开了，而且玩家战力够得着。

## 4. D 条目草稿

### D505 精英关难在对手的养成，不在它的手速（2026-12-22）

前两档靠对手的收入、水平和城堡血量调难度。精英档如果再加收入，玩家升兵就没有明确的目标。所以精英关的对手统一是老兵、收入正常，难度只来自它带的配装，玩家补上战力差就能追平。关卡自己的想法（开局金币、塔、兵营、首领城堡）保留。

### D506 推荐战力匀着涨，对手的战力逐关量（2026-12-22）

玩家看到的数字必须可信：战力等于推荐战力，胜率就是一半。42 张地图本身难易差很多，同样战力的对手在有的关胜率远不到一半。所以把推荐战力定成 1250 到 2050 的均匀台阶，再逐关反推对手该带多强的配装。好处是难度不会忽高忽低，坏处是对手的实际战力和推荐战力不相等；界面因此只写「推荐战力」，不写对手战力。

### D507 精英不另做面板（2026-12-22）

它是战役的第三个页签。理由见第 1 节。

### D508 每天一次的重打，全部关合计一次（2026-12-22）

突破卡只有这一个能反复拿的来源。按关各算一次的话，后期一天能刷 42 张，突破几天就满。合计一次，玩家自己挑关：缺哪个兵的卡，就打哪一关。

### D509 失败后先说差多少战力，再给一个按钮（2026-12-22）

战力不够时，失败结算在原来的建议下面写「推荐战力 X，你现在是 Y」和「去升级兵种」。战力够了还是输，不写差多少，按钮还在：继续升级总有用，但不说输在战力上。

@@TUNE@@

## 6. `GAMEPLAY.md` 要加的

放在 `Campaign` 一节，`Hard campaign` 之后：

> - **Elite campaign** (the third tab, `gate.open('elite')`: chapter 2 cleared): the same 42 maps against a rival who has grown. Elite stage n opens once Hard stage n is won. The rival plays at standard with a normal income and brings a loadout; what a stage gives either side (gold, barracks, towers, a boss's castle) stays. Each stage names a recommended power, from 1250 to 2050 in even steps: a player of that power wins about half the time (`ELITE` in campaign.ts holds the measured loadouts, docs/meta/elite.md). The three goals pay once each (`paid.elite`); a stage already won pays one breakthrough card and two shards again, once a day over all the stages. A player below the recommended power is shown both numbers and the way to the troops, in the brief and after a loss.

`npm run campaigntune -- elite tune|check [n]` 加进 `Commands` 一节。

## 7. 验证过的

@@CHECK@@

浏览器走查用 `scripts/lab/elite/eliteWalk.mjs`（无界面 Chrome，自动打完整局精英关；先起开发服务器，并打上第 2 节的补丁）：

```
node scripts/lab/elite/eliteWalk.mjs play --port 5255 --shots data/elite/shots
node scripts/lab/elite/eliteWalk.mjs measure --port 5255 --sizes 360x640 --shots data/elite/m
node scripts/lab/elite/eliteWalk.mjs measure --port 5255 --sizes 640x360 --debug-port 9525 --shots data/elite/m
```

| 存档 | 走了什么 | 结果 |
|---|---|---|
| 没开（`meta=0`） | 战役面板 | 只有普通、困难两个页签 |
| 刚开始（过了 3 关） | 冒险页、战役面板 | 没有精英卡，没有第三个页签 |
| 刚解锁（普通 14 关，困难 4 关） | 地图开 4 关；真打 1-4 | 战力 1000 对推荐 1310，输；结算写明差距；再来一局还是同一个对手；回菜单正常 |
| 后期（全通，战力 2067） | 真打 1-3 首通、下一关、1-1 重打两次 | 首通付一次；下一关是「1-4 · 精英」；当天第一次重打付突破卡 1、碎片 2，第二次不付 |

从结算点「下一关」进的简报，返回时回到冒险页，不是地图。普通和困难本来就是这样，精英跟着它。

360×640 和 640×360 各 13 种语言，每种量地图、三种简报、失败结算，共 130 个画面，没有精英部件溢出、重叠或被裁。工具还报了两样游戏原有的：星星图标（字符本来就藏在图后面）和横屏结算的「成就：」一行。量的过程中修了两处：竖屏小格上突破卡压住关号；横屏简报里推荐战力被挤到看不见的地方。

## 8. 没做、没验证的

- 没有在真手机上看过。
- 胜率是标准 AI 代打量的，不是真人。真人比它强多少，推荐战力就显得多宽松。
- 遥测里精英关的标签要等 `arena` 补 `matchLabel`、`matchDims`。
- 第 4 期另外三个系统（神器、天赋、突破）加进战力之后，如果 `forPower` 的配装构成变了，要重跑第 5 节的 `check`。
