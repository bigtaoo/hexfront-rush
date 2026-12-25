# recruit：招募（第 1 期）

写给集成会话，以及要接着这里写的 `home`、`shop`、`relics`、`tasks`、`calib`。

系统没开时（现在 `META_LEVEL` 是 0），玩家看到的和 0.7.4 一样：没有入口、没有红点、存档不动。

## 1. 做了什么

- 一抽 100 宝石或一张招募券；十连 900 宝石或十张券。每天一次免费，另一次看广告。
- 普通 55 / 稀有 30 / 史诗 12 / 传说 3，最迟第 30 抽必出传说。**算上保底，实际传说率是 5.01%**（公式算出 5.01%，四十万抽实测相符），概率页上也写着这个数。
- 一抽给同一个兵种的若干张卡：10 / 6 / 4 / 2 张。满级兵种的卡到手就是王冠，牌面直接写王冠数。
- 面板 `recruit`（盖牌桌）和 `recruit.odds`（概率公示），13 种语言。
- 池子是注册表：加一个池子只加一个文件，见第 3 节。

| 文件 | 内容 |
|---|---|
| `core/economy/recruit.ts` | 全部数字，调数值只改这里；概率页和 `npm run econ` 都读它 |
| `core/poolType.ts`、`recruit/poolList.ts`、`recruit/pool.ts` | 池子的写法、怎么找到各系统的池子、兵种池 |
| `recruit/roll.ts` | 抽什么：只看存档的 `salt`、次数、保底计数，不改任何东西 |
| `recruit/recruit.ts` | `RecruitSystem`：付什么、付多少、扣费和发卡、红点 |
| `recruit/RecruitPanel.ts`、`PullTable.ts`、`pullFace.ts`、`recruit.css` | 招募面板 |
| `recruit/OddsPanel.ts` | 概率公示 |

**写盘。** 扣费、次数、保底计数、当天免费的记号、发的卡，全在同一次写盘里，而且在翻第一张牌之前。翻牌只是把已经到手的东西亮出来，所以中途关页面不丢也不重复。

**翻牌。** 免费的和有券的，直接点哪张翻哪张；花宝石的先按按钮，再选一张，免得误点花钱。十连整桌自动翻，再点一下（牌桌或按钮都行）全部亮开，不会多买一次。减少动态时直接亮出结果。「还有 N 次」要等牌翻开才变，不提前泄底。

**十连的第十张。** 竖屏三排九张，第十张单独在最下面居中；横屏每排五张，两排正好。这一格放的是十张里最好的那张，最后翻。各抽的结果和顺序照旧，只是摆放换了位置。

## 2. 给别的系统

- **`home`：** `const r = hub.registry.get('recruit')`，商店页要的都在上面：
  - `r.pools()`：对这个玩家开着的池子；第 1 期是一个，系统没开时是空的。
  - `r.free(pool)`：今天的免费还在不在；`r.tickets(pool)`：手里几张券；`r.left(pool)`：还有几次必出传说（1 就是下一次）。
  - 红点用 `hub.dots('recruit')`；有免费次数或有券时亮，广告不亮。
  - 打开面板 `ctx.open('recruit')`。刷新时机听 `open`、`grant`、`spend`、`day`、`ad`，和面板一样。
- **`shop`（第 3 期）、`rewards`：** 发券就是 `{ k: 'ticket', n }`，不用通知这里。
- **`tasks`：** 听总线 `pull`：`{ pool, n, top }`，`n` 是 1 或 10，`top` 是其中几张传说。写完盘才发，一次操作发一次。
- **遥测：** `pull`，带 `pool`、`n`、`how`（`free` / `ticket` / `gems` / `ad`）。
- **`calib`、`econ`：** 改概率时 `odds` 要合计 100 且都是整数，有测试守着。

## 3. `relics` 怎么加自己的池子

只加一个文件 `src/app/meta/relics/pool.ts`，默认导出一个 `Pool`（写法见 `core/poolType.ts`，照抄 `recruit/pool.ts` 改）：

- `id: 'relics'`、`system: 'relics'`、`save: 'relicPull'`、`seed: 'relicPull'`。三样都不能和兵种池相同，重了启动时直接报错。
- `system` 决定什么时候出现：`relics` 对玩家开放时，招募面板顶上自动多出切换，只有一个池子时没有切换。
- `lots` 从差到好排，最后一组就是保底给的。圣物自己的名字和图标写在 `prizes` 的 `word`、`icon`；每组另有名字的话写 `word`。
- `ticket`、`ad` 可以不写，不写就只收宝石、没有广告；`freeDaily: 0` 就没有免费。
- 切换上的名字、「还有 N 次必出…」、概率页底下几行规则，写在 `words` 里，词放自己的 `lang/`。

招募的逻辑、面板、红点、概率页都不用改；测试里已经用假的圣物池走过一遍。

**到时要处理一处布局。** 360×640 竖屏多出一行切换后，十连的四排牌放不下，要滚动约 50 像素。只有一个池子时不滚动。

## 4. 契约够不够用

够用，没有要改 core 或 kit 的地方。`GiftDraw`、`Wallet.spend(…, mark)`、`arrives`、`Ads.watch`、`FlipBoard` 都直接用上了。

## 5. D 条目草稿

### D390 抽卡结果由存档决定，先写盘后翻牌（2026-12-22）

第 n 抽的结果只由 `seedOf(meta.salt, 'pull', n)` 和保底计数决定，十连就是连续十次单抽。扣费、计数、发卡是同一次写盘，发生在动画之前。

**没选的。** 点哪张牌影响结果：中途关页面再打开就能重抽，十连和单抽也对不上。牌面位置只是手感。

### D391 池子是一个文件（2026-12-22）

一个池子写明自己的概率、保底、价钱、发什么、属于哪个系统，放在那个系统目录的 `pool.ts`，招募自动找到。总共不超过两个（META-PLAN 5.3）。只有一个时界面不出现切换。

### D392 先用免费的，再用券，最后才花宝石；花宝石要先按按钮（2026-12-22）

单抽按这个顺序自动选，按钮上写着这次付什么。十连不动用当天的免费。免费和有券时点牌就翻，要花宝石时点牌不扣钱，必须按写着价钱的按钮。

**没选的。** 点牌直接扣宝石：连点时会误花。让玩家每次选用什么付：多一步，而顺序本来就只有一种合理的。

### D393 十连最好的一张放在第十格，最后翻（2026-12-22）

只换摆放，不换结果。竖屏单独一排，横屏在第二排末尾。点一下就全部亮开。

### D394 概率页写出算上保底的实际传说率（2026-12-22）

页上既有每抽的 3%，也有算上保底的 5.01%，还有每个兵种各自的概率和张数。所有数字从数值表算出来，改表不用改字。

## 6. 要集成会话改的

**现在就改：**

- **`DECISIONS.md`**：并入第 5 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/recruit.md](docs/meta/recruit.md) | Recruiting: the pools, the odds, the panels, what other systems need from it and how a second pool is added. | current |

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`**，放在兵种等级那条之后：

> - **Recruiting** (`src/app/meta/recruit`, numbers in `src/app/meta/core/economy/recruit.ts`; D390–D394): a pull costs 100 gems or a ticket, ten at once 900 gems or ten tickets; one a day is free and one more comes for an ad. A pull gives cards of one troop: common 55% (10 cards), rare 30% (6), epic 12% (4), legendary 3% (2). The 30th pull after the last legendary is legendary at the latest, which makes 5.01% of all pulls legendary; the panel says how many are left. The player turns cards on a face-down table; ten turn by themselves, the best last. Cards of a troop at the top level come as crowns. The *Odds* panel lists every rarity and troop.

## 7. 验证过的

- **额外要测的六条都有测试：** 任意起点连续 30 抽必有传说；概率合计 100；四十万抽的分布和表相符；同一份存档同一抽结果相同；十连和十次单抽逐抽一致；宝石和券都不够时什么也不变、也不写盘。
- **真实游戏里用 `?meta=1` 走过**（外壳从控制台临时挂上，因为 `home` 还没合并）：
  - 空存档：教程没过，系统没开，面板显示「即将开放」，没有红点。
  - 没有外围数据的老存档：正常打开，红点 1；免费翻一张后红点 0。
  - 宝石单抽、宝石十连、十张券十连（跨过保底，传说在最后一格）、点一下全部亮开、减少动态、看完广告发一张。
  - 十连翻到一半刷新：次数、宝石、卡数和刷新前完全一样。
  - 全部兵种满级：十张牌写的王冠加起来等于实际到账的 368。
- 不带 `?meta`（`META_LEVEL` 0）：主菜单照旧，没有任何入口，控制台没有报错。
- **布局：** 13 种语言 × 两个尺寸，共 208 个画面，招募的面板 0 处问题；十张牌都不用滚动。中文、德文、法文、俄文看过截图。
- `npm run econ` 用这张表跑过，没有异常项。
- `npm run check` 的各项分开跑过，全部通过：两份类型检查、204 个文件 1834 个测试、行数、每文件一个类。

## 8. 没做、没验证的

- **没从真菜单走进来过**，要等 `home`。
- 声音只核对了什么时候要求放哪个，没有听过。
- 广告用的是游戏自带的假广告（`?ads=fake`），没在平台上放过真的。
- 翻牌的流畅度没在真手机上看过；验证时页面在后台，浏览器会放慢动画。
- 除中文、德文、法文、俄文外，截图没有逐张看；文案没有母语者看过。
- 牌背、招募券、宝石还是字母木块，等 `art-1`。
- 花宝石抽的牌还没翻就切换语言，那张牌不再显示；卡已经到账，不会丢。
